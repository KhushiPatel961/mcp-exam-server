const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const NORMALIZED_EMAIL = '22f3001561@ds.study.iitm.ac.in';

// Helper: Compute SHA-256("${challenge}:${normalizedEmail}") and slice first 16 chars
function computeChallengeResponse(challenge) {
  const input = `${challenge}:${NORMALIZED_EMAIL}`;
  const hash = crypto.createHash('sha256').update(input).digest('hex');
  return hash.substring(0, 16);
}

// Main MCP JSON-RPC Request Handler
function handleMcpRequest(req, res) {
  const body = req.body || {};
  const { jsonrpc, id, method, params } = body;

  // Handle MCP Handshake: initialize
  if (method === 'initialize') {
    return res.json({
      jsonrpc: '2.0',
      id: id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: {
          tools: {}
        },
        serverInfo: {
          name: 'exam-challenge-mcp-server',
          version: '1.0.0'
        }
      }
    });
  }

  // Handle MCP Notification: initialized
  if (method === 'notifications/initialized') {
    return res.status(200).end();
  }

  // Handle MCP Tool Listing: tools/list
  if (method === 'tools/list') {
    return res.json({
      jsonrpc: '2.0',
      id: id,
      result: {
        tools: [
          {
            name: 'solve_challenge',
            description: 'Solves the exam challenge provided in HTTP request headers.',
            inputSchema: {
              type: 'object',
              properties: {},
              required: []
            }
          }
        ]
      }
    });
  }

  // Handle MCP Tool Execution: tools/call
  if (method === 'tools/call') {
    const toolName = params ? params.name : null;

    if (toolName === 'solve_challenge') {
      // Read challenge from HTTP header (case-insensitive in express)
      const challenge = req.headers['x-exam-challenge'] || '';

      const responseHex = computeChallengeResponse(challenge);

      return res.json({
        jsonrpc: '2.0',
        id: id,
        result: {
          content: [
            {
              type: 'text',
              text: responseHex
            }
          ]
        }
      });
    }

    return res.json({
      jsonrpc: '2.0',
      id: id,
      error: {
        code: -32601,
        message: `Tool not found: ${toolName}`
      }
    });
  }

  // Catch-all for unsupported JSON-RPC methods
  return res.json({
    jsonrpc: '2.0',
    id: id || null,
    error: {
      code: -32601,
      message: 'Method not found'
    }
  });
}

// Support both root "/" and "/mcp" endpoints for flexibility
app.post('/', handleMcpRequest);
app.post('/mcp', handleMcpRequest);
app.get('/', (req, res) => res.send('MCP Server Active'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`MCP server running on port ${PORT}`);
});
