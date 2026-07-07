import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  reservationId!: string;

  @Column()
  userId!: string;

  @Column('int')
  amount!: number; // ödenen tutar (kuruş)

  @CreateDateColumn()
  createdAt!: Date;
}
