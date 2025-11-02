import { Router } from 'express';
import { PublicOrganizerController } from '../../controllers/organizers/PublicOrganizerController';
import { authenticateToken } from '../../middleware/auth.middleware';

const router = Router();
const controller = new PublicOrganizerController();

// Require a valid token
router.use(authenticateToken);

/**
 * @route   GET /api/v1/public/organizers/active
 * @desc    Get active organizers (requires valid customer token)
 * @access  Private (Customer)
 */
router.get('/organizers/active', (req, res) => controller.getActiveOrganizers(req, res));

/**
 * @route   GET /api/v1/public/organizers/:organizerId/tournaments
 * @desc    Get tournaments for a given organizer id (requires valid token)
 * @access  Private (Any authenticated user)
 */
router.get('/organizers/:organizerId/tournaments', (req, res) => controller.getOrganizerTournaments(req, res));

export default router;


