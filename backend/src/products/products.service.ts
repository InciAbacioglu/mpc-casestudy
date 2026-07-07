import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from './product.entity';

@Injectable()
export class ProductsService implements OnModuleInit {
  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
  ) {}

  // Sunucu ilk açıldığında çalışır: tablo boşsa örnek ürün ekler
  async onModuleInit() {
    const count = await this.productRepo.count();
    if (count === 0) {
      await this.productRepo.save([
        {
          name: 'Limited Sneaker',
          price: 12999,
          totalStock: 5,
          availableStock: 5,
        },
        { name: 'Rare Hoodie', price: 7999, totalStock: 3, availableStock: 3 },
        {
          name: 'Collector Cap',
          price: 4999,
          totalStock: 1,
          availableStock: 1,
        },
      ]);
    }
  }

  // Tüm ürünleri getirir
  findAll(): Promise<Product[]> {
    return this.productRepo.find();
  }
}
