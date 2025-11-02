import { Request, Response } from 'express';
import { OrganizerService } from '../../services/organizers/OrganizerService';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    accountType: string;
    sessionId: string;
  };
}

export class OrganizerController {
  private organizerService: OrganizerService;

  constructor() {
    this.organizerService = new OrganizerService();
  }

  /**
   * Get tournaments for the authenticated organizer
   * Organizer ID is extracted from the JWT token
   */
  async getTournaments(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      // Get organizer ID from token (set by auth middleware)
      const organizerId = req.user?.userId || req.body.userId;

      if (!organizerId) {
        res.status(401).json({
          success: false,
          message: 'Organizer ID not found in token'
        });
        return;
      }

      // Verify user is an organizer
      const isOrganizer = await this.organizerService.verifyOrganizer(organizerId);
      if (!isOrganizer) {
        res.status(403).json({
          success: false,
          message: 'User is not an organizer'
        });
        return;
      }

      // Fetch tournaments
      const tournaments = await this.organizerService.getOrganizerTournaments(organizerId);

      res.json({
        success: true,
        message: 'Tournaments fetched successfully',
        data: {
          tournaments,
          count: tournaments.length
        }
      });
    } catch (error) {
      console.error('Error in getTournaments:', error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to fetch tournaments'
      });
    }
  }

  /**
   * Get registered players for a tournament
   * Token in body, tournament ID in URL parameter
   */
  async getTournamentPlayers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      // Get organizer ID from token
      const organizerId = req.user?.userId || req.body.userId;
      const tournamentId = req.params.tournamentId;

      if (!organizerId) {
        res.status(401).json({
          success: false,
          message: 'Organizer ID not found in token'
        });
        return;
      }

      if (!tournamentId) {
        res.status(400).json({
          success: false,
          message: 'Tournament ID is required'
        });
        return;
      }

      // Verify user is an organizer
      const isOrganizer = await this.organizerService.verifyOrganizer(organizerId);
      if (!isOrganizer) {
        res.status(403).json({
          success: false,
          message: 'User is not an organizer'
        });
        return;
      }

      // Fetch registered players (service will verify tournament ownership)
      const players = await this.organizerService.getTournamentRegisteredPlayers(tournamentId, organizerId);

      res.json({
        success: true,
        message: 'Registered players fetched successfully',
        data: {
          tournamentId,
          players,
          count: players.length
        }
      });
    } catch (error) {
      console.error('Error in getTournamentPlayers:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch registered players';
      
      // Handle specific errors
      if (errorMessage.includes('not found')) {
        res.status(404).json({
          success: false,
          message: errorMessage
        });
      } else if (errorMessage.includes('does not belong')) {
        res.status(403).json({
          success: false,
          message: errorMessage
        });
      } else {
        res.status(500).json({
          success: false,
          message: errorMessage
        });
      }
    }
  }

  /**
   * Get tournament status (organizer-only)
   * Requires valid organizer token and tournament ownership
   */
  async getTournamentStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const organizerId = req.user?.userId || req.body.userId;
      const tournamentId = req.params.tournamentId;

      if (!organizerId) {
        res.status(401).json({ success: false, message: 'Organizer ID not found in token' });
        return;
      }

      if (!tournamentId) {
        res.status(400).json({ success: false, message: 'Tournament ID is required' });
        return;
      }

      // Verify user is an organizer
      const isOrganizer = await this.organizerService.verifyOrganizer(organizerId);
      if (!isOrganizer) {
        res.status(403).json({ success: false, message: 'User is not an organizer' });
        return;
      }

      const statusInfo = await this.organizerService.getTournamentStatus(tournamentId, organizerId);

      res.json({
        success: true,
        message: 'Tournament status fetched successfully',
        data: {
          tournamentId,
          status: statusInfo.status,
          isStarted: statusInfo.status === 'started',
          startedAt: statusInfo.startedAt
        }
      });
    } catch (error) {
      console.error('Error in getTournamentStatus:', error);
      const message = error instanceof Error ? error.message : 'Failed to fetch tournament status';
      if (message.includes('not found')) {
        res.status(404).json({ success: false, message });
      } else if (message.includes('does not belong')) {
        res.status(403).json({ success: false, message });
      } else {
        res.status(500).json({ success: false, message });
      }
    }
  }

  /**
   * Start a tournament (organizer-only)
   * Requires valid organizer token and tournament ownership
   */
  async startTournament(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const organizerId = req.user?.userId || req.body.userId;
      const tournamentId = req.params.tournamentId;

      if (!organizerId) {
        res.status(401).json({ success: false, message: 'Organizer ID not found in token' });
        return;
      }

      if (!tournamentId) {
        res.status(400).json({ success: false, message: 'Tournament ID is required' });
        return;
      }

      // Verify user is an organizer
      const isOrganizer = await this.organizerService.verifyOrganizer(organizerId);
      if (!isOrganizer) {
        res.status(403).json({ success: false, message: 'User is not an organizer' });
        return;
      }

      const updated = await this.organizerService.startTournament(tournamentId, organizerId);

      res.json({
        success: true,
        message: 'Tournament started successfully',
        data: {
          tournamentId: updated.id,
          status: updated.status,
          startedAt: updated.startedAt
        }
      });
    } catch (error) {
      console.error('Error in startTournament:', error);
      const message = error instanceof Error ? error.message : 'Failed to start tournament';
      if (message.includes('not found')) {
        res.status(404).json({ success: false, message });
      } else if (message.includes('does not belong')) {
        res.status(403).json({ success: false, message });
      } else {
        res.status(500).json({ success: false, message });
      }
    }
  }

  /**
   * Create a round for a tournament (organizer-only)
   * Requires valid organizer token and tournament ownership
   */
  async createRound(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const organizerId = req.user?.userId || req.body.userId;
      const tournamentId = req.params.tournamentId;

      if (!organizerId) {
        res.status(401).json({ success: false, message: 'Organizer ID not found in token' });
        return;
      }

      if (!tournamentId) {
        res.status(400).json({ success: false, message: 'Tournament ID is required' });
        return;
      }

      // Validate request body
      const { roundNumber, roundName, roundDisplayName, status, isFreezed } = req.body;

      if (!roundNumber || typeof roundNumber !== 'number') {
        res.status(400).json({ success: false, message: 'roundNumber is required and must be a number' });
        return;
      }

      // Validate status if provided
      if (status && !['pending', 'active', 'completed'].includes(status)) {
        res.status(400).json({ success: false, message: 'status must be one of: pending, active, completed' });
        return;
      }

      // Verify user is an organizer
      const isOrganizer = await this.organizerService.verifyOrganizer(organizerId);
      if (!isOrganizer) {
        res.status(403).json({ success: false, message: 'User is not an organizer' });
        return;
      }

      // Create round (service will verify tournament ownership)
      const round = await this.organizerService.createRound(tournamentId, organizerId, {
        roundNumber,
        roundName,
        roundDisplayName,
        status: status as 'pending' | 'active' | 'completed' | undefined,
        isFreezed
      });

      res.status(201).json({
        success: true,
        message: 'Round created successfully',
        data: {
          round: {
            id: round.id,
            tournamentId: round.tournamentId,
            roundNumber: round.roundNumber,
            roundName: round.roundName,
            roundDisplayName: round.roundDisplayName,
            status: round.status,
            isFreezed: round.isFreezed,
            createdAt: round.createdAt
          }
        }
      });
    } catch (error) {
      console.error('Error in createRound:', error);
      const message = error instanceof Error ? error.message : 'Failed to create round';
      if (message.includes('not found')) {
        res.status(404).json({ success: false, message });
      } else if (message.includes('does not belong')) {
        res.status(403).json({ success: false, message });
      } else if (message.includes('already exists')) {
        res.status(409).json({ success: false, message });
      } else {
        res.status(500).json({ success: false, message });
      }
    }
  }
}

