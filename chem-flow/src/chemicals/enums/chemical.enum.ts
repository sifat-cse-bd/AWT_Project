export enum PhysicalState {
  LIQUID = 'LIQUID',
  SOLID = 'SOLID',
  GAS = 'GAS',
}

export enum StorageCategory {
  FLAMMABLE = 'FLAMMABLE',
  ACID = 'ACID',
  OXIDIZING_ACID = 'OXIDIZING_ACID',
  BASE = 'BASE',
  OXIDIZER = 'OXIDIZER',
  TOXIC = 'TOXIC',
  GENERAL = 'GENERAL',
  WATER_REACTIVE = 'WATER_REACTIVE',
  COMPRESSED_GAS = 'COMPRESSED_GAS',
}

export enum StorageType {
    CABINET = 'CABINET',                       // Storage cabinet
    OPEN_RACK = 'OPEN_RACK',                   // Open storage rack
    FRIDGE = 'FRIDGE',                         // Refrigerator
    EXPLOSION_FRIDGE = 'EXPLOSION_FRIDGE',     // Explosion-proof refrigerator
    FREEZER = 'FREEZER',                       // Freezer
    DESICCATOR = 'DESICCATOR',                 // Moisture-free storage chamber
    FUME_HOOD = 'FUME_HOOD',                   // Chemical fume extraction enclosure
    GAS_RACK = 'GAS_RACK',                     // Gas cylinder storage rack
}

export enum StockStatus {
  AVAILABLE = 'AVAILABLE',
  LOW_STOCK = 'LOW_STOCK',
  OUT_OF_STOCK = 'OUT_OF_STOCK',
}

export enum MeasuringUnit {
  // Volume
  ML = 'ml',     // Milliliter (e.g., Ethanol, Hydrochloric Acid)
  L = 'L',       // Liter (e.g., Nitrogen Gas Cylinder)
  UL = 'uL',     // Microliter (micro-pipetting)

  // Mass / Weight
  MG = 'mg',     // Milligram (trace reagents)
  G = 'g',       // Gram (e.g., Sodium Hydroxide, Sodium Chloride)
  KG = 'kg',     // Kilogram (bulk solids)

  // Concentration / Amount of Substance
  MOL = 'mol',   // Mole
  MMOL = 'mmol', // Millimole
  PPM = 'ppm',   // Parts per million
}