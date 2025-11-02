import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('tournaments')
export class Tournament {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tournament_name', type: 'varchar', length: 100 })
  tournamentName: string;

  @Column({ name: 'tournament_id', type: 'varchar', length: 20, unique: true })
  tournamentId: string;

  @Column({ name: 'organizer_id', type: 'uuid' })
  organizerId: string;

  @Column({ name: 'venue_id', type: 'uuid', nullable: true })
  venueId: string | null;

  @Column({ name: 'game_type', type: 'varchar', length: 50, nullable: true })
  gameType: string | null;

  @Column({ name: 'tournament_date', type: 'date', nullable: true })
  tournamentDate: Date | null;

  @Column({ name: 'tournament_time', type: 'time', nullable: true })
  tournamentTime: string | null;

  @Column({ name: 'registration_deadline', type: 'timestamp', nullable: true })
  registrationDeadline: Date | null;

  @Column({ name: 'max_players', type: 'integer', nullable: true })
  maxPlayers: number | null;

  @Column({ name: 'entry_fee', type: 'decimal', precision: 10, scale: 2, nullable: true })
  entryFee: number | null;

  @Column({ name: 'prize_pool', type: 'decimal', precision: 10, scale: 2, nullable: true })
  prizePool: number | null;

  @Column({ type: 'varchar', length: 50, default: 'scheduled' })
  status: string;

  @Column({ name: 'started_at', type: 'timestamp', nullable: true })
  startedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

