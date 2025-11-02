import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('rounds')
@Index(['tournamentId', 'roundNumber'], { unique: true })
export class Round {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tournament_id', type: 'uuid' })
  tournamentId: string;

  @Column({ name: 'round_number', type: 'integer' })
  roundNumber: number;

  @Column({ name: 'round_name', type: 'varchar', length: 100, nullable: true })
  roundName: string | null;

  @Column({ name: 'round_display_name', type: 'varchar', length: 100, nullable: true })
  roundDisplayName: string | null;

  @Column({ name: 'is_freezed', type: 'boolean', default: false })
  isFreezed: boolean;

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status: 'pending' | 'active' | 'completed';

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
