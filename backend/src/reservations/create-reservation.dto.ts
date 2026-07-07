import { IsString, IsNotEmpty } from 'class-validator';

export class CreateReservationDto {
  @IsString()
  @IsNotEmpty()
  productId!: string;

  @IsString()
  @IsNotEmpty()
  userId!: string;
}

export class CheckoutDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;
}
