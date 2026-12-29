import{CreateEquipmentDto}from'./create-equipment.dto.js';
import{PartialType}from  '@nestjs/swagger';

export class UpdateEquipmentDto extends PartialType(CreateEquipmentDto){}