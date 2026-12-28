import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { HazardTagEntity } from './hazard-tag.entity.js';
import {
  CompatibilitySeverity,
  HazardCategory,
} from '../enums/compatibility.enum.js';

@Entity('incompatibility_rules')
@Unique('uq_incompatibility_rule_tags', ['tagAId', 'tagBId'])
export class IncompatibilityRuleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tag_a_id', type: 'uuid' })
  tagAId: string;

  @Column({ name: 'tag_b_id', type: 'uuid' })
  tagBId: string;

  @ManyToOne(() => HazardTagEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tag_a_id' })
  tagA: Relation<HazardTagEntity>;

  @ManyToOne(() => HazardTagEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tag_b_id' })
  tagB: Relation<HazardTagEntity>;

  @Column({ type: 'enum', enum: CompatibilitySeverity })
  severity: CompatibilitySeverity;

  @Column({ name: 'hazard_category', type: 'enum', enum: HazardCategory })
  hazardCategory: HazardCategory;

  @Column({ name: 'reaction_summary', type: 'text' })
  reactionSummary: string;

  @Column({ name: 'storage_recommendation', type: 'text' })
  storageRecommendation: string;
}
