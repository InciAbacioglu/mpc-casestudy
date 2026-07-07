import { ReservationsService } from './reservations.service';
import { ReservationStatus } from './reservation.entity';
import { ConflictException } from '@nestjs/common';

// Veritabanı olmadan, servisin yarış-durumu mantığını test ediyoruz:
// atomik UPDATE kaç satır etkilediyse ona göre doğru davranıyor mu?
describe('ReservationsService — reserve()', () => {
  function buildService(executeResult: { affected: number }) {
    // Sahte (mock) query builder zinciri
    const qb: any = {
      update: () => qb,
      set: () => qb,
      where: () => qb,
      andWhere: () => qb,
      execute: jest.fn().mockResolvedValue(executeResult),
    };
    const manager: any = {
      createQueryBuilder: () => qb,
      findOne: jest.fn().mockResolvedValue({ id: 'p1', price: 1000 }),
      create: (_entity: any, value: any) => value,
      save: jest
        .fn()
        .mockImplementation((v: any) => Promise.resolve({ id: 'r1', ...v })),
    };
    const dataSource: any = { transaction: (cb: any) => cb(manager) };
    const reservationRepo: any = {};
    return new ReservationsService(reservationRepo, dataSource);
  }

  it('stok varsa ACTIVE bir rezervasyon oluşturur', async () => {
    const service = buildService({ affected: 1 }); // stok düştü
    const result = await service.reserve('p1', 'ali');
    expect(result.status).toBe(ReservationStatus.ACTIVE);
    expect(result.productId).toBe('p1');
  });

  it('stok bittiyse (0 satır etkilendiyse) Conflict hatası fırlatır', async () => {
    const service = buildService({ affected: 0 }); // stok yok
    await expect(service.reserve('p1', 'ali')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
