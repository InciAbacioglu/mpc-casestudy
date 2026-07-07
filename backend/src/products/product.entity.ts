import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column('int')
  price!: number;

  @Column('int')
  totalStock!: number;

  @Column('int')
  availableStock!: number;
}
