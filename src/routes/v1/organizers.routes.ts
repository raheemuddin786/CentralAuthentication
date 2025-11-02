import { Router } from 'express';
import { OrganizerController } from '../../controllers/organizers/OrganizerController';
import { authenticateToken } from '../../middleware/auth.middleware';
import { extractOrganizerId } from '../../middleware/organizer.middleware';

const router = Router();
const organizerController = new OrganizerController();

// All routes require authentication
router.use(authenticateToken);
router.use(extractOrganizerId);

/**
 * @route   GET /api/v1/organizers/tournaments
 * @desc    Get tournaments for the authenticated organizer
 * @access  Private (Organizer only)
 * @note    Organizer ID is extracted from the JWT token in Authorization header
 */
router.get('/tournaments', (req, res) => {
  organizerController.getTournaments(req, res);
});

/**
 * @route   POST /api/v1/organizers/tournaments
 * @desc    Get tournaments for the authenticated organizer (token in body)
 * @access  Private (Organizer only)
 * @note    Organizer ID is extracted from the JWT token in request body
 */
router.post('/tournaments', (req, res) => {
  organizerController.getTournaments(req, res);
});

/**
 * @route   POST /api/v1/organizers/tournaments/:tournamentId/players
 * @desc    Get registered players for a specific tournament
 * @access  Private (Organizer only)
 * @note    Token in request body, tournament ID in URL parameter
 */
router.post('/tournaments/:tournamentId/players', (req, res) => {
  organizerController.getTournamentPlayers(req, res);
});

/**
 * @route   GET /api/v1/organizers/tournaments/:tournamentId/status
 * @desc    Get tournament status
 * @access  Private (Organizer only)
 */
router.get('/tournaments/:tournamentId/status', (req, res) => {
  organizerController.getTournamentStatus(req, res);
});

/**
 * @route   PATCH /api/v1/organizers/tournaments/:tournamentId/start
 * @desc    Start a tournament (set status = 'started')
 * @access  Private (Organizer only)
 */
router.patch('/tournaments/:tournamentId/start', (req, res) => {
  organizerController.startTournament(req, res);
});

/**
 * @route   POST /api/v1/organizers/tournaments/:tournamentId/rounds
 * @desc    Create a round for a tournament
 * @access  Private (Organizer only)
 * @note    Requires valid organizer token and tournament ownership
 */
router.post('/tournaments/:tournamentId/rounds', (req, res) => {
  organizerController.createRound(req, res);
});

export default router;

