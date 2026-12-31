import { Box, Link, Typography } from '@mui/material';

export interface GuideImage {
  file: string;
  alt: string;
  caption: string;
}

const GuideScreenshot = ({ file, alt, caption }: GuideImage) => {
  const src = `/guide/${file}.jpg`;

  return (
    <Box component="figure" sx={{ m: 0, maxWidth: 1080 }}>
      <Link href={src} target="_blank" rel="noopener"
        aria-label={`View full-size screenshot in a new tab: ${alt}`}
        sx={{ display: 'block' }}>
        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
          <Box component="img" src={src} alt={alt} width={1800} height={1125} loading="lazy"
            sx={{ width: '100%', height: 'auto', display: 'block' }} />
        </Box>
        <Typography component="span" variant="body2" sx={{ display: 'inline-block', mt: 0.75 }}>
          View full size
        </Typography>
      </Link>
      <Typography component="figcaption" variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
        {caption}
      </Typography>
    </Box>
  );
};

export default GuideScreenshot;
