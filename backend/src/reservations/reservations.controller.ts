import { Controller, Post, Get, Body, Param, Query } from '@nestjs/common';
import { ReservationsService } from './reservations.service';
import { CreateReservationDto, CheckoutDto } from './create-reservation.dto';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  // POST /reservations  → ürün rezerve et
  @Post()
  reserve(@Body() dto: CreateReservationDto) {
    return this.reservationsService.reserve(dto.productId, dto.userId);
  }

  // POST /reservations/:id/checkout  → ödemeyi tamamla
  @Post(':id/checkout')
  checkout(@Param('id') id: string, @Body() dto: CheckoutDto) {
    return this.reservationsService.checkout(id, dto.userId);
  }

  // GET /reservations?userId=ali  → kullanıcının rezervasyonları
  @Get()
  findByUser(@Query('userId') userId: string) {
    return this.reservationsService.findByUser(userId);
  }
}
