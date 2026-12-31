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
            It takes {rules.meaningfulPursuitPoints} lifetime points to qualify. An early commitment takes at least{' '}
            {rules.commitmentThreshold} interest and a {rules.commitmentLead}-point lead. Four- and five-stars wait longer before deciding.
            In Prospect Market, compare your projected interest with other schools’ before deciding how many points to spend.
          </Typography>
        </li>
        <li>
          <Typography component="h3" variant="subtitle2">Finish your class</Typography>
          <Typography variant="body2" color="text.secondary">
            Check Prospect Market in Week 6 for unsigned recruits with room on your roster. On Signing Day, the eligible team with the most interest wins.
            Choose Results anytime to let the AI finish.
          </Typography>
        </li>
      </Box>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Done</Button>
    </DialogActions>
  </Dialog>
);
