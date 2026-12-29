import { PartialType } from "@nestjs/swagger";
import { CreateShelveDto } from "./create-shelves.dto.js";

export class UpdateShelveDto extends PartialType(CreateShelveDto){}