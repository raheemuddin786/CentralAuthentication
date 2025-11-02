import { AppDataSource } from '../../config/orm';
import { User } from '../../entities/auth/User.entity';
import { Tournament } from '../../entities/Tournament.entity';
import { Round } from '../../entities/Round.entity';

export class OrganizerService {
  /**
   * Get tournaments for a specific organizer
   * organizerId is the user.id from the JWT token
   */
  async getOrganizerTournaments(organizerId: string): Promise<any[]> {
    try {
      // Verify organizer exists
      const userRepository = AppDataSource.getRepository(User);
      const organizer = await userRepository.findOne({
        where: {
          id: organizerId,
          userType: 'organizer',
          isActive: true
        }
      });

      if (!organizer) {
        throw new Error('Organizer not found');
      }

      // Query tournaments where organizer_id matches the user.id
      // First, try direct match
      const tournamentRepository = AppDataSource.getRepository(Tournament);
      let tournaments = await tournamentRepository.find({
        where: { organizerId: organizerId },
        order: { createdAt: 'DESC' }
      });

      // If no tournaments found with direct match, try through organizer_profiles
      if (tournaments.length === 0) {
        const query = `
          SELECT t.* 
          FROM tournaments t
          INNER JOIN organizer_profiles op ON t.organizer_id = op.id
          WHERE op.user_id = $1
          ORDER BY t.created_at DESC
        `;
        const rawTournaments = await AppDataSource.query(query, [organizerId]);
        
        // Convert raw results to Tournament entities if needed
        if (rawTournaments.length > 0) {
          tournaments = rawTournaments.map((raw: any) => {
            const tournament = new Tournament();
            tournament.id = raw.id;
            tournament.tournamentName = raw.tournament_name;
            tournament.tournamentId = raw.tournament_id;
            tournament.organizerId = raw.organizer_id;
            tournament.venueId = raw.venue_id;
            tournament.gameType = raw.game_type;
            tournament.tournamentDate = raw.tournament_date;
            tournament.tournamentTime = raw.tournament_time;
            tournament.registrationDeadline = raw.registration_deadline;
            tournament.maxPlayers = raw.max_players;
            tournament.entryFee = raw.entry_fee ? parseFloat(raw.entry_fee) : null;
            tournament.prizePool = raw.prize_pool ? parseFloat(raw.prize_pool) : null;
            tournament.status = raw.status;
            tournament.description = raw.description;
            tournament.createdAt = raw.created_at;
            tournament.updatedAt = raw.updated_at;
            return tournament;
          });
        }
      }

      return tournaments;
    } catch (error) {
      console.error('Error fetching organizer tournaments:', error);
      throw error;
    }
  }

  /**
   * Get all active organizers (for authenticated customers)
   */
  async getActiveOrganizers(): Promise<any[]> {
    try {
      // Try to include profile picture column if present in schema
      const baseSelect = `
        SELECT 
          u.id AS user_id,
          u.identifier,
          u.identifier_type,
          u.is_verified,
          u.created_at AS user_created_at,
          op.id AS organizer_profile_id,
          op.org_id,
          op.organization_name,
          op.contact_person_name,
          op.phone,
          op.email,
          op.city,
          op.state,
          op.country,
          op.is_premium,
          op.created_at AS profile_created_at`;

      const fromWhereOrder = `
        FROM users u
        INNER JOIN organizer_profiles op ON op.user_id = u.id
        WHERE u.user_type = 'organizer' AND u.is_active = TRUE
        ORDER BY op.organization_name ASC, op.created_at DESC`;

      // 1) Try profile_picture_url
      try {
        const q1 = `${baseSelect}, op.profile_picture_url AS profile_picture_url ${fromWhereOrder}`;
        return await AppDataSource.query(q1);
      } catch (err1) {
        // 2) Fallback to profile_pic if exists
        try {
          const q2 = `${baseSelect}, op.profile_pic AS profile_picture_url ${fromWhereOrder}`;
          return await AppDataSource.query(q2);
        } catch (err2) {
          // 3) Final fallback without picture column
          const q3 = `${baseSelect} ${fromWhereOrder}`;
          return await AppDataSource.query(q3);
        }
      }
    } catch (error) {
      console.error('Error fetching active organizers:', error);
      throw error;
    }
  }

  /**
   * Get tournament status (with organizer ownership verification)
   */
  async getTournamentStatus(tournamentId: string, organizerUserId: string): Promise<{ status: string; startedAt: Date | null }> {
    try {
      const tournamentRepository = AppDataSource.getRepository(Tournament);
      const tournament = await tournamentRepository.findOne({ where: { id: tournamentId } });
      if (!tournament) {
        throw new Error('Tournament not found');
      }

      // Verify ownership: direct match or through organizer_profiles
      let isOwner = tournament.organizerId === organizerUserId;
      if (!isOwner) {
        const query = `
          SELECT 1 
          FROM organizer_profiles op 
          WHERE op.id = $1 AND op.user_id = $2
        `;
        const res = await AppDataSource.query(query, [tournament.organizerId, organizerUserId]);
        isOwner = res.length > 0;
      }

      if (!isOwner) {
        throw new Error('Tournament does not belong to this organizer');
      }

      return {
        status: tournament.status,
        startedAt: tournament.startedAt
      };
    } catch (error) {
      console.error('Error fetching tournament status:', error);
      throw error;
    }
  }

  /**
   * Start a tournament (set status = 'started') with organizer ownership verification
   */
  async startTournament(tournamentId: string, organizerUserId: string): Promise<Tournament> {
    try {
      const tournamentRepository = AppDataSource.getRepository(Tournament);
      const tournament = await tournamentRepository.findOne({ where: { id: tournamentId } });
      if (!tournament) {
        throw new Error('Tournament not found');
      }

      // Verify ownership: direct match or through organizer_profiles
      let isOwner = tournament.organizerId === organizerUserId;
      if (!isOwner) {
        const query = `
          SELECT 1 
          FROM organizer_profiles op 
          WHERE op.id = $1 AND op.user_id = $2
        `;
        const res = await AppDataSource.query(query, [tournament.organizerId, organizerUserId]);
        isOwner = res.length > 0;
      }

      if (!isOwner) {
        throw new Error('Tournament does not belong to this organizer');
      }

      // Update status and started_at
      tournament.status = 'started';
      tournament.startedAt = new Date();
      await tournamentRepository.save(tournament);
      return tournament;
    } catch (error) {
      console.error('Error starting tournament:', error);
      throw error;
    }
  }

  /**
   * Verify if user is an organizer
   */
  async verifyOrganizer(userId: string): Promise<boolean> {
    try {
      const userRepository = AppDataSource.getRepository(User);
      const organizer = await userRepository.findOne({
        where: {
          id: userId,
          userType: 'organizer',
          isActive: true
        }
      });
      return !!organizer;
    } catch (error) {
      console.error('Error verifying organizer:', error);
      return false;
    }
  }

  /**
   * Get registered players for a tournament
   * Verifies that the tournament belongs to the organizer
   */
  async getTournamentRegisteredPlayers(tournamentId: string, organizerId: string): Promise<any[]> {
    try {
      // First verify the tournament belongs to this organizer
      const tournamentRepository = AppDataSource.getRepository(Tournament);
      const tournament = await tournamentRepository.findOne({
        where: { id: tournamentId }
      });

      if (!tournament) {
        throw new Error('Tournament not found');
      }

      // Verify tournament belongs to organizer (direct match or through organizer_profiles)
      let isOwner = tournament.organizerId === organizerId;
      
      if (!isOwner) {
        // Check if organizer_id references organizer_profiles.id
        const query = `
          SELECT op.user_id 
          FROM organizer_profiles op 
          WHERE op.id = $1 AND op.user_id = $2
        `;
        const result = await AppDataSource.query(query, [tournament.organizerId, organizerId]);
        isOwner = result.length > 0;
      }

      if (!isOwner) {
        throw new Error('Tournament does not belong to this organizer');
      }

      // Query registered players with customer profile and user details
      const query = `
        SELECT 
          tr.id as registration_id,
          tr.registration_date,
          tr.payment_status,
          tr.payment_amount,
          tr.payment_method,
          tr.status as registration_status,
          cp.id as customer_profile_id,
          cp.first_name,
          cp.last_name,
          cp.phone,
          cp.profile_pic,
          cp.skill_level,
          cp.rating,
          cp.city,
          cp.state,
          cp.country,
          u.id as user_id,
          u.identifier as email,
          u.is_verified,
          u.created_at as user_created_at
        FROM tournament_registrations tr
        INNER JOIN customer_profiles cp ON tr.customer_id = cp.id
        INNER JOIN users u ON cp.user_id = u.id
        WHERE tr.tournament_id = $1
        ORDER BY tr.registration_date DESC
      `;

      const players = await AppDataSource.query(query, [tournamentId]);

      return players.map((player: any) => ({
        registrationId: player.registration_id,
        registrationDate: player.registration_date,
        paymentStatus: player.payment_status,
        paymentAmount: player.payment_amount ? parseFloat(player.payment_amount) : null,
        paymentMethod: player.payment_method,
        registrationStatus: player.registration_status,
        // Player information (flattened)
        userId: player.user_id,
        customerProfileId: player.customer_profile_id,
        firstName: player.first_name,
        lastName: player.last_name,
        fullName: `${player.first_name || ''} ${player.last_name || ''}`.trim(),
        email: player.email,
        phone: player.phone,
        profilePic: player.profile_pic,
        skillLevel: player.skill_level,
        rating: player.rating,
        city: player.city,
        state: player.state,
        country: player.country,
        isVerified: player.is_verified,
        userCreatedAt: player.user_created_at
      }));
    } catch (error) {
      console.error('Error fetching tournament registered players:', error);
      throw error;
    }
  }

  /**
   * Verify tournament ownership by organizer
   * Returns true if organizer owns the tournament, throws error otherwise
   */
  private async verifyTournamentOwnership(tournamentId: string, organizerUserId: string): Promise<void> {
    const tournamentRepository = AppDataSource.getRepository(Tournament);
    const tournament = await tournamentRepository.findOne({ where: { id: tournamentId } });

    if (!tournament) {
      throw new Error('Tournament not found');
    }

    // Verify ownership: direct match or through organizer_profiles
    let isOwner = tournament.organizerId === organizerUserId;
    if (!isOwner) {
      const query = `
        SELECT 1 
        FROM organizer_profiles op 
        WHERE op.id = $1 AND op.user_id = $2
      `;
      const res = await AppDataSource.query(query, [tournament.organizerId, organizerUserId]);
      isOwner = res.length > 0;
    }

    if (!isOwner) {
      throw new Error('Tournament does not belong to this organizer');
    }
  }

  /**
   * Create a round for a tournament
   * Verifies that the tournament belongs to the organizer
   */
  async createRound(
    tournamentId: string,
    organizerUserId: string,
    roundData: {
      roundNumber: number;
      roundName?: string;
      roundDisplayName?: string;
      status?: 'pending' | 'active' | 'completed';
      isFreezed?: boolean;
    }
  ): Promise<Round> {
    try {
      // Verify tournament ownership
      await this.verifyTournamentOwnership(tournamentId, organizerUserId);

      // Check if round with same number already exists for this tournament
      const roundRepository = AppDataSource.getRepository(Round);
      const existingRound = await roundRepository.findOne({
        where: {
          tournamentId: tournamentId,
          roundNumber: roundData.roundNumber
        }
      });

      if (existingRound) {
        throw new Error(`Round ${roundData.roundNumber} already exists for this tournament`);
      }

      // Create new round
      const newRound = new Round();
      newRound.tournamentId = tournamentId;
      newRound.roundNumber = roundData.roundNumber;
      newRound.roundName = roundData.roundName || null;
      newRound.roundDisplayName = roundData.roundDisplayName || null;
      newRound.status = roundData.status || 'active';
      newRound.isFreezed = roundData.isFreezed || false;

      const savedRound = await roundRepository.save(newRound);

      return savedRound;
    } catch (error) {
      console.error('Error creating round:', error);
      throw error;
    }
  }
}

