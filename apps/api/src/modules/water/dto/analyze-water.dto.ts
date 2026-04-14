import { IsString, IsNumber, IsOptional, Min, Max } from 'class-validator';

export class AnalyzeWaterDto {
  @IsString()
  sensor_id: string;

  @IsNumber()
  @Min(0)
  usage_liters: number;

  @IsNumber()
  @Min(0)
  pressure_bar: number;

  @IsOptional()
  @IsNumber()
  temperature?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(14)
  ph_level?: number;

  @IsOptional()
  @IsString()
  tenant_id?: string;
}
