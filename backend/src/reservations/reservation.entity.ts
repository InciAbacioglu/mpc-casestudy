import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

export enum ReservationStatus {
  ACTIVE = 'ACTIVE', // rezerve edildi, henüz ödenmedi
  CHECKED_OUT = 'CHECKED_OUT', // ödeme tamamlandı
  EXPIRED = 'EXPIRED', // süresi doldu, iptal
}

@Entity('reservations')
export class Reservation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  productId!: string;

  @Column()
  userId!: string; // gerçek giriş sistemi yok; basitlik için kullanıcı adı gibi

  @Column({
    type: 'enum',
    enum: ReservationStatus,
    default: ReservationStatus.ACTIVE,
  })
  status!: ReservationStatus;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date; // oluşturulma + 2 dakika

  @CreateDateColumn()
  createdAt!: Date;
}
