import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedSafetyRulesMigration1732650000001 implements MigrationInterface {
  name = 'SeedSafetyRulesMigration1732650000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.incompatibility_rules_severity_enum
          AS ENUM ('SAFE', 'CAUTION', 'DANGER', 'CRITICAL_BLOCK');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE public.incompatibility_rules_hazard_category_enum
          AS ENUM ('TOXIC_GAS', 'FIRE_EXPLOSION', 'VIOLENT_EXOTHERMIC', 'CORROSION', 'GENERAL');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`
      ALTER TABLE incompatibility_rules
        ALTER COLUMN severity TYPE public.incompatibility_rules_severity_enum
          USING severity::text::public.incompatibility_rules_severity_enum,
        ALTER COLUMN hazard_category TYPE public.incompatibility_rules_hazard_category_enum
          USING hazard_category::text::public.incompatibility_rules_hazard_category_enum
    `);
    await queryRunner.query(`
      INSERT INTO hazard_tags (code, name, description) VALUES
        ('STRONG_OXIDIZER', 'Strong oxidizer', 'May intensify combustion or react dangerously with combustible materials.'),
        ('FLAMMABLE_LIQUID', 'Flammable liquid', 'Liquid with a significant fire hazard; consult the product SDS.'),
        ('INORGANIC_ACID', 'Inorganic acid', 'Inorganic acidic material; segregate from incompatible bases and cyanides.'),
        ('ORGANIC_ACID', 'Organic acid', 'Organic acidic material; consult SDS for oxidizer and base incompatibilities.'),
        ('STRONG_BASE', 'Strong base', 'Caustic base; segregate from acids.'),
        ('CYANIDE', 'Cyanide', 'Acid contact may release highly toxic hydrogen cyanide gas.'),
        ('SULFIDE', 'Sulfide', 'Acid contact may release toxic hydrogen sulfide gas.'),
        ('WATER_REACTIVE', 'Water reactive', 'Contact with water or aqueous materials may release heat or flammable gas.'),
        ('ORGANIC_PEROXIDE', 'Organic peroxide', 'Potentially unstable oxidizing material; segregate per SDS.'),
        ('TOXIC', 'Toxic', 'Toxicity hazard; use dedicated containment and SDS procedures.'),
        ('ORGANIC_MATERIAL', 'Organic material', 'Combustible or oxidizable organic material.'),
        ('AQUEOUS_SOLUTION', 'Aqueous solution', 'Water-containing material.')
      ON CONFLICT (code) DO UPDATE
      SET name = EXCLUDED.name, description = EXCLUDED.description
    `);

    await queryRunner.query(`
      WITH rule_seed (
        tag_a_code, tag_b_code, severity, hazard_category,
        reaction_summary, storage_recommendation
      ) AS (
        VALUES
          ('INORGANIC_ACID', 'STRONG_BASE', 'CRITICAL_BLOCK', 'VIOLENT_EXOTHERMIC',
           'Acid-base neutralization can release substantial heat and cause splashing or boiling.',
           'Keep acids and bases in separate, compatible cabinets with secondary containment.'),
          ('ORGANIC_ACID', 'STRONG_BASE', 'CRITICAL_BLOCK', 'VIOLENT_EXOTHERMIC',
           'Acid-base neutralization can release heat and cause splashing.',
           'Keep acids and bases in separate, compatible cabinets with secondary containment.'),
          ('CYANIDE', 'INORGANIC_ACID', 'CRITICAL_BLOCK', 'TOXIC_GAS',
           'Acid contact with cyanides may release hydrogen cyanide (HCN), an acutely lethal gas.',
           'Keep cyanides in a dedicated, dry, acid-free toxic-material cabinet.'),
          ('CYANIDE', 'ORGANIC_ACID', 'CRITICAL_BLOCK', 'TOXIC_GAS',
           'Acid contact with cyanides may release hydrogen cyanide (HCN), an acutely lethal gas.',
           'Keep cyanides in a dedicated, dry, acid-free toxic-material cabinet.'),
          ('INORGANIC_ACID', 'SULFIDE', 'CRITICAL_BLOCK', 'TOXIC_GAS',
           'Acid contact with sulfides may release toxic hydrogen sulfide (H2S) gas.',
           'Store sulfides dry and segregated from all acids.'),
          ('ORGANIC_ACID', 'SULFIDE', 'CRITICAL_BLOCK', 'TOXIC_GAS',
           'Acid contact with sulfides may release toxic hydrogen sulfide (H2S) gas.',
           'Store sulfides dry and segregated from all acids.'),
          ('FLAMMABLE_LIQUID', 'STRONG_OXIDIZER', 'CRITICAL_BLOCK', 'FIRE_EXPLOSION',
           'Strong oxidizers can cause ignition or intensify fire when contaminated with flammable liquids.',
           'Store oxidizers separately from flammables and combustible materials.'),
          ('ORGANIC_MATERIAL', 'STRONG_OXIDIZER', 'CRITICAL_BLOCK', 'FIRE_EXPLOSION',
           'Strong oxidizers may react violently with organic or combustible materials.',
           'Store oxidizers separately from organic and combustible materials.'),
          ('ORGANIC_PEROXIDE', 'STRONG_OXIDIZER', 'DANGER', 'FIRE_EXPLOSION',
           'Combining oxidizing materials can increase fire or explosion risk.',
           'Segregate oxidizers and organic peroxides according to their current SDS instructions.'),
          ('AQUEOUS_SOLUTION', 'WATER_REACTIVE', 'CRITICAL_BLOCK', 'VIOLENT_EXOTHERMIC',
           'Water-reactive materials may generate heat, fire, or flammable gas on contact with water.',
           'Keep water-reactive chemicals dry and physically separated from aqueous solutions.'),
          ('ORGANIC_MATERIAL', 'ORGANIC_PEROXIDE', 'CRITICAL_BLOCK', 'FIRE_EXPLOSION',
           'Organic peroxides can react dangerously with organic or combustible materials.',
           'Use dedicated storage and separation specified by the peroxide SDS.')
      )
      INSERT INTO incompatibility_rules (
        tag_a_id, tag_b_id, severity, hazard_category,
        reaction_summary, storage_recommendation
      )
      SELECT tag_a.id, tag_b.id,
             rule_seed.severity::public.incompatibility_rules_severity_enum,
             rule_seed.hazard_category::public.incompatibility_rules_hazard_category_enum,
             rule_seed.reaction_summary, rule_seed.storage_recommendation
      FROM rule_seed
      JOIN hazard_tags tag_a ON tag_a.code = rule_seed.tag_a_code
      JOIN hazard_tags tag_b ON tag_b.code = rule_seed.tag_b_code
      ON CONFLICT (tag_a_id, tag_b_id) DO UPDATE
      SET severity = EXCLUDED.severity,
          hazard_category = EXCLUDED.hazard_category,
          reaction_summary = EXCLUDED.reaction_summary,
          storage_recommendation = EXCLUDED.storage_recommendation
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM incompatibility_rules r
      USING hazard_tags tag_a, hazard_tags tag_b
      WHERE r.tag_a_id = tag_a.id
        AND r.tag_b_id = tag_b.id
        AND (tag_a.code, tag_b.code) IN (
          ('INORGANIC_ACID', 'STRONG_BASE'),
          ('ORGANIC_ACID', 'STRONG_BASE'),
          ('CYANIDE', 'INORGANIC_ACID'),
          ('CYANIDE', 'ORGANIC_ACID'),
          ('INORGANIC_ACID', 'SULFIDE'),
          ('ORGANIC_ACID', 'SULFIDE'),
          ('FLAMMABLE_LIQUID', 'STRONG_OXIDIZER'),
          ('ORGANIC_MATERIAL', 'STRONG_OXIDIZER'),
          ('ORGANIC_PEROXIDE', 'STRONG_OXIDIZER'),
          ('AQUEOUS_SOLUTION', 'WATER_REACTIVE'),
          ('ORGANIC_MATERIAL', 'ORGANIC_PEROXIDE')
        )
    `);
    await queryRunner.query(`
        ALTER TABLE incompatibility_rules
          ALTER COLUMN severity TYPE varchar(32) USING severity::text,
          ALTER COLUMN hazard_category TYPE varchar(32) USING hazard_category::text
    `);
    await queryRunner.query(
      'DROP TYPE IF EXISTS public.incompatibility_rules_severity_enum',
    );
    await queryRunner.query(
      'DROP TYPE IF EXISTS public.incompatibility_rules_hazard_category_enum',
    );
  }
}

export { SeedSafetyRulesMigration1732650000001 as SeedSafetyRulesMigration };
