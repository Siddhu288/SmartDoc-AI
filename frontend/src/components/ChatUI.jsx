import React from 'react';
import { Box, Typography, Paper } from '@mui/material';
import Markdown from 'react-markdown';

const ChatUI = ({ messages }) => {
  const containerRef = React.useRef(null);

  React.useEffect(() => {
  if (containerRef.current) {
    containerRef.current.scrollTop = containerRef.current.scrollHeight;
  }
}, [messages]);

  return (
    <Box
      ref={containerRef}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        p: 2,
        overflowY: 'auto',
        height: '100%',
        bgcolor: 'background.default',
      }}
    >
      {messages.map((msg, idx) => (
        <Box
          key={idx}
          sx={{
            alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
            maxWidth: { xs: '94%', sm: '75%' },
            minWidth: 0,
          }}
        >
          <Paper
                elevation={1}
                sx={{
                  p: 1.5,
                  bgcolor: msg.sender === 'user' ? '#6666AD' : '#6666AD',
                  color: msg.sender === 'user' ? '#ffffff' : '#ffffff',
                  wordBreak: 'break-word',
                  position: 'relative', // needed for the tail
                  borderRadius: 2,      // rounded corners
                  '&::after': {
                    content: "''",
                    position: 'absolute',
                    width: 0,
                    height: 0,
                    bottom: 0,
                  },
                }}
              >
            {msg.sender === 'user' ? (
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>{msg.text}</Typography>
            ) : (
              <Box sx={{ lineHeight: 1.55, '& > * + *': { mt: 1 }, '& :is(h1,h2,h3,h4,h5,h6)': { fontSize: '1.1rem', fontWeight: 700 }, '& ul, & ol': { pl: 3 }, '& ul': { listStyle: 'disc' }, '& ol': { listStyle: 'decimal' }, '& pre': { overflowX: 'auto', p: 1, bgcolor: 'rgba(0,0,0,0.15)' } }}>
                <Markdown skipHtml>{msg.text}</Markdown>
              </Box>
            )}
          </Paper>
        </Box>
      ))}
    </Box>
  );
};

export default ChatUI;
