import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron } from '@nestjs/schedule';
import { Repository, DataSource, LessThanOrEqual } from 'typeorm';
import { Reservation, ReservationStatus } from './reservation.entity';
import { Order } from './order.entity';
import { Product } from '../products/product.entity';

// Rezervasyonun kaç dakika geçerli olacağı
const RESERVATION_MINUTES = 2;

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservationRepo: Repository<Reservation>,
    private readonly dataSource: DataSource,
  ) {}

  // 1) REZERVE ET — yarış durumuna karşı güvenli
  async reserve(productId: string, userId: string): Promise<Reservation> {
    return this.dataSource.transaction(async (manager) => {
      // ATOMİK düşürme: sadece stok > 0 ise 1 azalt
      const result = await manager
        .createQueryBuilder()
        .update(Product)
        .set({ availableStock: () => '"availableStock" - 1' })
        .where('id = :id', { id: productId })
        .andWhere('"availableStock" > 0')
        .execute();

      // Hiçbir satır etkilenmediyse: ya ürün yok ya da stok bitti
      if (result.affected === 0) {
        const exists = await manager.findOne(Product, {
          where: { id: productId },
        });
        if (!exists) throw new NotFoundException('Ürün bulunamadı');
        throw new ConflictException('Ürün stokta kalmadı');
      }

      // Stok başarıyla düştü → rezervasyonu oluştur
      const reservation = manager.create(Reservation, {
        productId,
        userId,
        status: ReservationStatus.ACTIVE,
        expiresAt: new Date(Date.now() + RESERVATION_MINUTES * 60 * 1000),
      });
      return manager.save(reservation);
    });
  }

  // 2) CHECKOUT — koşullu, çift işlemeyi engeller
  async checkout(reservationId: string, userId: string): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      const reservation = await manager.findOne(Reservation, {
        where: { id: reservationId },
      });
      if (!reservation) throw new NotFoundException('Rezervasyon bulunamadı');

      // Sadece hâlâ ACTIVE ve süresi geçmemişse CHECKED_OUT yap
      const updated = await manager
        .createQueryBuilder()
        .update(Reservation)
        .set({ status: ReservationStatus.CHECKED_OUT })
        .where('id = :id', { id: reservationId })
        .andWhere('status = :active', { active: ReservationStatus.ACTIVE })
        .andWhere('"expiresAt" > :now', { now: new Date() })
        .execute();

      if (updated.affected === 0) {
        throw new ConflictException(
          'Rezervasyon aktif değil veya süresi dolmuş',
        );
      }

      // Fiyatı almak için ürünü bul, siparişi oluştur
      const product = await manager.findOne(Product, {
        where: { id: reservation.productId },
      });
      const order = manager.create(Order, {
        reservationId,
        userId,
        amount: product!.price,
      });
      return manager.save(order);
    });
  }

  // 3) SÜRESİ DOLANLARI TEMİZLE — her 30 saniyede bir otomatik çalışır
  @Cron('*/30 * * * * *')
  async expireReservations(): Promise<void> {
    const expired = await this.reservationRepo.find({
      where: {
        status: ReservationStatus.ACTIVE,
        expiresAt: LessThanOrEqual(new Date()),
      },
    });

    for (const res of expired) {
      await this.dataSource.transaction(async (manager) => {
        // Sadece hâlâ ACTIVE ise EXPIRED yap (çift geri eklemeyi önler)
        const updated = await manager
          .createQueryBuilder()
          .update(Reservation)
          .set({ status: ReservationStatus.EXPIRED })
          .where('id = :id', { id: res.id })
          .andWhere('status = :active', { active: ReservationStatus.ACTIVE })
          .execute();

        // Gerçekten biz süresini doldurduysak stoğu geri ver
        if (updated.affected === 1) {
          await manager
            .createQueryBuilder()
            .update(Product)
            .set({ availableStock: () => '"availableStock" + 1' })
            .where('id = :id', { id: res.productId })
            .execute();
        }
      });
    }
  }

  // Yardımcı: bir kullanıcının rezervasyonlarını listele (frontend için)
  findByUser(userId: string): Promise<Reservation[]> {
    return this.reservationRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }
}
