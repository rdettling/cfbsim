import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useEffect, useRef } from 'react';
import {
  Box, Button, FormControl, InputLabel, ListItemButton, NativeSelect, Paper, Stack, Typography,
} from '@mui/material';
import { Link as RouterLink, useMatch, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import GuideScreenshot from './GuideScreenshot';
import { GUIDE_GROUPS, GUIDE_TOPICS, getGuideTopic, getGuideTopicSearch } from './guideTopics';

const GuideWorkspace = () => {
  const [params, setParams] = useSearchParams();
  const topic = getGuideTopic(params.get('topic'));
  const topicIndex = GUIDE_TOPICS.indexOf(topic);
  const previous = GUIDE_TOPICS[topicIndex - 1];
  const next = GUIDE_TOPICS[topicIndex + 1];
  const inDynasty = useMatch(ROUTES.DYNASTY_HOW_TO_PLAY);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusArticle = useRef(false);

  useEffect(() => {
    if (!focusArticle.current) return;
    focusArticle.current = false;
    headingRef.current?.focus();
  }, [topic.id]);

  return (
    <Box sx={{ flex: { lg: 1 }, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <FormControl variant="standard" fullWidth sx={{ display: { lg: 'none' } }}>
        <InputLabel htmlFor="guide-topic">Guide topic</InputLabel>
        <NativeSelect
          value={topic.id}
          inputProps={{ id: 'guide-topic' }}
          onChange={event => setParams(getGuideTopicSearch(event.target.value))}
        >
          {GUIDE_GROUPS.map(group => (
            <optgroup key={group.label} label={group.label}>
              {group.topics.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </optgroup>
          ))}
        </NativeSelect>
      </FormControl>

      <Box sx={{
        flex: { lg: 1 }, minHeight: 0, display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '248px minmax(0, 1fr)' },
        gridTemplateRows: { lg: 'minmax(0, 1fr)' }, gap: 1.5,
      }}>
        <Paper component="nav" aria-label="Guide topics" variant="outlined" sx={{
          display: { xs: 'none', lg: 'block' }, overflowY: 'auto', minHeight: 0, p: 1.25,
        }}>
          {GUIDE_GROUPS.map(group => (
            <Box key={group.label} sx={{
              '& + &': { borderTop: '1px solid', borderColor: 'divider', mt: 1, pt: 1 },
            }}>
              <Typography component="h2" variant="caption" color="text.secondary" sx={{
                px: 1.25, py: 0.75, display: 'block', fontWeight: 700,
                letterSpacing: '0.08em', textTransform: 'uppercase',
              }}>
                {group.label}
              </Typography>
              {group.topics.map(item => (
                <ListItemButton key={item.id} component={RouterLink} to={{ search: getGuideTopicSearch(item.id) }}
                  selected={topic.id === item.id} aria-current={topic.id === item.id ? 'page' : undefined}
                  onClick={event => {
                    if (topic.id !== item.id && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                      focusArticle.current = true;
                    }
                  }}
                  sx={{ minHeight: 36, borderRadius: 1, px: 1.25, py: 0.5, justifyContent: 'space-between', gap: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: topic.id === item.id ? 700 : 500 }}>
                    {item.label}
                  </Typography>
                  <ChevronRightIcon fontSize="small" sx={{
                    flexShrink: 0, color: topic.id === item.id ? 'primary.main' : 'text.secondary',
                  }} />
                </ListItemButton>
              ))}
            </Box>
          ))}
        </Paper>

        <Paper key={topic.id} component="article" aria-labelledby="guide-article-title" tabIndex={0}
          variant="outlined" sx={{ minWidth: 0, minHeight: 0, overflowY: { lg: 'auto' } }}>
          <Box sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 }, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography ref={headingRef} component="h2" variant="h5" id="guide-article-title" tabIndex={-1}
              sx={{ outline: 'none' }}>
              {topic.label}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: '75ch' }}>{topic.summary}</Typography>
          </Box>
          <Stack sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }} spacing={3}>
            {topic.sections.map(section => (
              <Stack component="section" key={section.title} spacing={1} sx={{
                '& + &': { pt: 2.5, borderTop: '1px solid', borderColor: 'divider' },
              }}>
                <Typography component="h3" variant="h6">
                  {section.title}
                </Typography>
                <Typography sx={{ maxWidth: '76ch' }}>{section.text}</Typography>
                {section.image && <GuideScreenshot {...section.image} />}
              </Stack>
            ))}
            <Stack component="nav" aria-label="Continue reading" direction="row" spacing={1} useFlexGap
              sx={{ flexWrap: 'wrap', pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
              {[previous, next].map((item, index) => item && (
                <Button key={item.id} component={RouterLink} to={{ search: getGuideTopicSearch(item.id) }}
                  onClick={event => {
                    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) focusArticle.current = true;
                  }}
                  sx={{ textAlign: 'left' }}>
                  {index === 0 ? 'Previous' : 'Next'} · {item.label}
                </Button>
              ))}
              {!next && <Button component={RouterLink} to={inDynasty ? ROUTES.DYNASTY_ABOUT : ROUTES.ABOUT}>
                About CFB Sim
              </Button>}
            </Stack>
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
};

export default GuideWorkspace;
