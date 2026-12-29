import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';

import { StorageEntity } from './storage.entity.js';

@Entity('shelves')
export class ShelvesEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ unique: true })
    shelfCode: string;

    @Column()
    shelfNumber: number;

    @Column({ default: 0 })
    currentProductCount: number;

    @Column({ default: true })
    hasSpace: boolean;

    @Column({ default: false })
    hasSpillTray: boolean;

    @Column({ type: 'text', nullable: true })
    description: string | null;

    //Many to One relationship with cascade
    @ManyToOne(() => StorageEntity, (storage) => storage.shelves, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'storageId' })
    storage: Relation<StorageEntity>;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;

    @DeleteDateColumn()
    deletedAt: Date | null;
}


//   @PrimaryGeneratedColumn({ name: 'shelf_id' })
//   shelfId: number;

//   @Column({
//     name: 'shelf_code',
//     type: 'varchar',
//     length: 50,
//     unique: true,
//   })
//   shelfCode: string;

//   @Column({ name: 'has_space', type: 'boolean', default: true })
//   hasSpace: boolean;

//   @Column({ name: 'total_product', type: 'int', default: 0 })
//   totalProduct: number;

//   @ManyToOne(() => Compartment, { nullable: false, onDelete: 'CASCADE' })
//   @JoinColumn({
//     name: 'compartment_id',
//     referencedColumnName: 'compartmentId',
//   })
//   compartment: Compartment;

//   @CreateDateColumn({ name: 'created_at' })
//   createdAt: Date;

//   @UpdateDateColumn({ name: 'updated_at' })
//   updatedAt: Date;

//   @DeleteDateColumn({ name: 'deleted_at' })
//   deletedAt: Date;
// }