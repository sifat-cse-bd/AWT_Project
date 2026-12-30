import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
  OneToOne,
  RelationId,
} from 'typeorm';
import type { Relation } from 'typeorm';
import {
  ConsumerType,
  RegisterableUserRole as UserRole,
} from '../dto/create-user.dto.js';
export { RegisterableUserRole as UserRole } from '../dto/create-user.dto.js';
import { Admin } from '../../admin/entities/admin.entity.js';
import { Membership } from '../../groups/entities/membership.entity.js';
import { MemberProfile } from './member-profile.entity.js';
import { VerificationDocument } from './verification-document.entity.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  userId: string;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;

  @Column({ type: 'varchar', unique: true, nullable: true })
  googleSubject: string | null;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.MEMBER })
  role: UserRole;

  @Column({
    type: 'enum',
    enum: ConsumerType,
    enumName: 'users_consumertype_enum',
    nullable: true,
  })
  consumerType: ConsumerType | null;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date;

  //relationship add
  @ManyToOne(() => Admin, (admin) => admin.users, {
    nullable: true,
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'adminId', referencedColumnName: 'adminId' })
  admin?: Relation<Admin>;

  @RelationId((user: User) => user.admin)
  adminId?: string;

  @OneToMany(() => Membership, (membership) => membership.user)
  memberships?: Relation<Membership[]>;

  @OneToOne(() => MemberProfile, (profile) => profile.user)
  memberProfile?: Relation<MemberProfile>;

  @OneToMany(() => VerificationDocument, (document) => document.user)
  verificationDocuments?: Relation<VerificationDocument[]>;
}
