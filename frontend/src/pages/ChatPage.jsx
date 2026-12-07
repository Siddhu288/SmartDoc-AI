import React, { useState } from "react";
import ChatUI from "../components/ChatUI";
import api from "../api";
import { CustomThemeProvider } from "../contexts/ThemeContext";
import FileUploadButton from "./FileUploadButton";
import {
  Box,
  Button,
  TextField,
  AppBar,
  Toolbar,
  Typography,
  Container,
} from "@mui/material";

const ChatPage = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(null);

  const handleSendMessage = async () => {
    if (loading || input.trim() === "") return;

    const userMessage = { sender: "user", text: input };
    setMessages((prevMessages) => [...prevMessages, userMessage]);
    setInput("");
    await receiveReply('qa', { query: input, stream: true });
  };

  async function receiveReply(action, body) {
    if (loading) return;
    setLoading(action);
    setMessages(previous => [...previous, { sender: 'ai', text: action === 'qa' ? 'Finding an answer...' : 'Summarizing...' }]);
    const show = text => setMessages(previous => [...previous.slice(0, -1), { sender: 'ai', text }]);
    let reply = '';
    try {
      const response = await fetch(`${api.defaults.baseURL}/api/v1/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok || !response.body) throw new Error(`Request failed (${response.status})`);
      if (response.headers.get('content-type')?.includes('application/json')) {
        reply = (await response.json()).answer;
      } else {
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          reply += value;
          show(reply);
        }
      }
      show(reply || 'No response was returned. Please try again.');
    } catch (error) {
      console.error('Document request failed:', error);
      show(reply ? `${reply}\n\nResponse interrupted. Please try again.` : 'Could not get a response. Please try again.');
    } finally {
      setLoading(null);
    }
  }

  return (
  
      <CustomThemeProvider>
        <Box sx={{ display: "flex", flexDirection: "column", height: "100vh" }}>
          <AppBar position="static">
            <Toolbar>
              <Typography variant="h6" sx={{ flexGrow: 1 }}>
                SmartDoc AI Chat
              </Typography>
              <Button
                variant="contained"
                onClick={() => receiveReply('summarize', {})}
                disabled={Boolean(loading)}
                sx={{
                  backgroundColor: "#383F94", // background
                  color: "white", // text color
                  "&:hover": {
                    backgroundColor: "#383F99", // slightly lighter/darker maroon
                  },
                  "&.Mui-disabled": {
                    backgroundColor: "#383F94", // darker maroon when disabled
                    color: "white",
                  },
                }}
              >
                {loading === 'summarize' ? "Summarizing..." : "Summarize"}
              </Button>
            </Toolbar>
          </AppBar>

          <Box sx={{ flex: 1, overflow: "auto" }}>
            <CustomThemeProvider>
            <ChatUI messages={messages} />
            </CustomThemeProvider>
            {/* {messages} */}
          </Box>

          <Container
            sx={{
              display: "flex",
              py: 2,
              borderTop: 1,
              borderColor: "divider",
              gap: 1,
              alignItems: "center",
            }}
          >
            <FileUploadButton />

            <TextField
              variant="outlined"
              placeholder="Ask a question or type a command..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === "Enter") handleSendMessage();
              }}
              fullWidth
              disabled={Boolean(loading)}
            />

            {/* + Button to select files */}

            <input
              type="file"
              id="chat-file-input"
              style={{ display: "none" }}
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files);
                console.log("Selected files:", files);
                // handle files (attach or upload)
              }}
            />

            <Button
              onClick={handleSendMessage}
              disabled={Boolean(loading)}
              variant="contained"
              sx={{
                width: "100px",
                backgroundColor: "#383F94",
                "&:hover": { backgroundColor: "#383F99" },
                "&.Mui-disabled": {
                  backgroundColor: "#383F94",
                  color: "white",
                },
              }}
            >
              {loading === 'qa' ? "Sending..." : "Send"}
            </Button>
          </Container>
        </Box>
      </CustomThemeProvider>
  );
};

export default ChatPage;
