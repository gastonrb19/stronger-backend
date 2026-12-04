import {Entity, Column, PrimaryGeneratedColumn} from 'typeorm';

@Entity()
export class Role {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    roleName : string;

    @Column({nullable: true})
    roleDescription?: string;
}
