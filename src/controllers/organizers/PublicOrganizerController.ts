import { Request, Response } from 'express';
import { OrganizerService } from '../../services/organizers/OrganizerService';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    accountType: string; // 'customer' | 'organizer' | 'admin'
    sessionId: string;
  };
}

export class PublicOrganizerController {
  private organizerService: OrganizerService;

  constructor() {
    this.organizerService = new OrganizerService();
  }

  async getActiveOrganizers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      // Any valid authenticated user can access; role check removed per requirement

      const organizers = await this.organizerService.getActiveOrganizers();

      res.json({
        success: true,
        message: 'Active organizers fetched successfully',
        data: {
          count: organizers.length,
          organizers
        }
      });
    } catch (error) {
      console.error('Error fetching active organizers:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch active organizers' });
    }
  }

  /**
   * Get tournaments for a specific organizer by organizerId (public/customer accessible)
   * Token is validated by middleware; no role restriction
   */
  async getOrganizerTournaments(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const organizerId = req.params.organizerId || req.query.organizerId as string;
      if (!organizerId) {
        res.status(400).json({ success: false, message: 'Organizer ID is required' });
        return;
      }

      const tournaments = await this.organizerService.getOrganizerTournaments(organizerId);

      res.json({
        success: true,
        message: 'Organizer tournaments fetched successfully',
        data: {
          organizerId,
          count: tournaments.length,
          tournaments
        }
      });
    } catch (error) {
      console.error('Error fetching organizer tournaments (public):', error);
      const message = error instanceof Error ? error.message : 'Failed to fetch organizer tournaments';
      if (message.includes('not found')) {
        res.status(404).json({ success: false, message });
      } else {
        res.status(500).json({ success: false, message });
      }
    }
  }
}


