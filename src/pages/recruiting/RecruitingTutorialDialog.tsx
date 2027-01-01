import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import type { RecruitingPageData } from '../../types/pages';

interface RecruitingTutorialDialogProps {
  pointBudget: number;
  perProspectCap: number;
  rules: NonNullable<RecruitingPageData['rules']>;
  onClose: () => void;
}

export const RecruitingTutorialDialog = ({ pointBudget, perProspectCap, rules, onClose }: RecruitingTutorialDialogProps) => (
  <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="recruiting-tutorial-title"
    slotProps={{ paper: { sx: { m: { xs: 2, sm: 4 }, width: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' } } } }}>
    <DialogTitle id="recruiting-tutorial-title">How to Recruit</DialogTitle>
    <DialogContent dividers>
      <Box component="ol" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 2, '& li::marker': { fontWeight: 700 } }}>
        <li>
          <Typography component="h3" variant="subtitle2">Build your board</Typography>
          <Typography variant="body2" color="text.secondary">
            Open Prospect Market or pick a position under Roster needs. Check a recruit’s fit and interest, then choose Add to Board.
          </Typography>
        </li>
        <li>
          <Typography component="h3" variant="subtitle2">Spend your weekly points</Typography>
          <Typography variant="body2" color="text.secondary">
            Use This week’s bid in the prospect panel or on My Board. Your cap is {perProspectCap} points per recruit.
            A {rules.meaningfulPursuitPoints}-point bid leaves {pointBudget - rules.meaningfulPursuitPoints} for the AI.
            Choose Advance Week to see what happens.
          </Typography>
        </li>
        <li>
          <Typography component="h3" variant="subtitle2">Read the race</Typography>
          <Typography variant="body2" color="text.secondary">
            Keep a recruit on your board and spend {rules.meaningfulPursuitPoints} lifetime points to qualify if you have room in your class.
            In Prospect Market, compare your interest and forecast bids before deciding where to spend your points.
          </Typography>
        </li>
        <li>
          <Typography component="h3" variant="subtitle2">Finish your class</Typography>
          <Typography variant="body2" color="text.secondary">
            All recruits decide on Signing Day after Week 6. The eligible team with the most interest wins each recruit.
            Choose Signing Day in the offseason calendar to let the AI finish.
          </Typography>
        </li>
      </Box>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Done</Button>
    </DialogActions>
  </Dialog>
);
