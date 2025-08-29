import { useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import Editor from '@monaco-editor/react'
import { useParams, useSearchParams, Link, useLocation } from 'react-router-dom'
import styled from 'styled-components'
import './App.css'

const AppContainer = styled.div`
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #1e1e1e;
  color: #ffffff;
`

const Header = styled.header`
  background: #2d2d30;
  padding: 12px 20px;
  border-bottom: 1px solid #3e3e42;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
`

const HeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
`

const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`

const Logo = styled(Link)`
  color: #007acc;
  text-decoration: none;
  font-size: 18px;
  font-weight: bold;
  &:hover {
    color: #0098ff;
  }
`

const Input = styled.input`
  background: #3c3c3c;
  border: 1px solid #5a5a5a;
  color: #ffffff;
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 14px;
  min-width: 120px;
  
  &:focus {
    outline: none;
    border-color: #007acc;
  }
  
  &::placeholder {
    color: #888;
  }
`

const Button = styled.button`
  background: #007acc;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: background 0.2s;
  
  &:hover {
    background: #0098ff;
  }
  
  &:disabled {
    background: #5a5a5a;
    cursor: not-allowed;
  }
`

const RunButton = styled(Button)`
  background: #28a745;
  
  &:hover {
    background: #218838;
  }
`

const StatusBadge = styled.span`
  background: ${props => props.$online ? '#28a745' : '#dc3545'};
  color: white;
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
`

const MainContent = styled.div`
  flex: 1;
  display: flex;
  overflow: hidden;
`

const EditorContainer = styled.div`
  background: #1e1e1e;
  display: flex;
  flex-direction: column;
`

const OutputContainer = styled.div`
  background: #252526;
  display: flex;
  flex-direction: column;
  min-width: 300px;
`

const OutputHeader = styled.div`
  background: #2d2d30;
  padding: 8px 16px;
  border-bottom: 1px solid #3e3e42;
  font-size: 14px;
  font-weight: 500;
  display: flex;
  justify-content: space-between;
  align-items: center;
`

const ClearButton = styled.button`
  background: none;
  border: none;
  color: #888;
  cursor: pointer;
  font-size: 12px;
  
  &:hover {
    color: #fff;
  }
`

const OutputContent = styled.div`
  flex: 1;
  padding: 16px;
  overflow-y: auto;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.4;
  white-space: pre-wrap;
  word-wrap: break-word;
`

const ErrorOutput = styled.div`
  color: #f44336;
  margin-bottom: 8px;
`

const SuccessOutput = styled.div`
  color: #4caf50;
  margin-bottom: 8px;
`

const InfoOutput = styled.div`
  color: #2196f3;
  margin-bottom: 8px;
`

const LoadingSpinner = styled.div`
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid #f3f3f3;
  border-top: 2px solid #007acc;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
`

function App() {
  const params = useParams();
  const location = useLocation();
  const [search] = useSearchParams();
  const initial = params.roomId || search.get('room') || 'default';
  const [roomId, setRoomId] = useState(initial);
  const [username, setUsername] = useState(location.state?.username || '');
  const [content, setContent] = useState(`// Welcome to CodeCollab!
// Try running this sample code:

console.log("Hello, World!");

// Simple function example
function greet(name) {
  return "Hello, " + name + "!";
}

console.log(greet("Developer"));

// Array operations
const numbers = [1, 2, 3, 4, 5];
const doubled = numbers.map(n => n * 2);
console.log("Original:", numbers);
console.log("Doubled:", doubled);

// Change language in the dropdown to see syntax highlighting for different languages!`);
  const [presence, setPresence] = useState(1);
  const [output, setOutput] = useState(() => {
    try {
      const saved = localStorage.getItem('cc_output');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isRunning, setIsRunning] = useState(false);
  const [language, setLanguage] = useState('javascript');
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(true);
  const [isRegistered, setIsRegistered] = useState(false);
  const [userInfo, setUserInfo] = useState(null);
  const [roomSettings, setRoomSettings] = useState({ allowUserEdits: true });
  const [pendingPermissionRequests, setPendingPermissionRequests] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [showChat, setShowChat] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [stdinText, setStdinText] = useState('');
  const monacoRef = useRef(null);
  const initialConnectTimeoutRef = useRef(null);

  const socket = useMemo(() => {
    // Create a single socket instance with better configuration
    const socketInstance = io('http://localhost:4000', {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      forceNew: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      autoConnect: true
    });

    return socketInstance;
  }, []);

  // Join room and wire events
  useEffect(() => {
    if (!socket) return;

    // Check initial connection status
    if (socket.connected) {
      setIsConnected(true);
      setIsConnecting(false);
      // If already connected, register immediately
      socket.emit('register-user', { roomId, username });
    }

    const handleConnect = () => {
      setIsConnected(true);
      setIsConnecting(false);
      addOutput('Connected to server', 'success');

      // Register user immediately after connection
      socket.emit('register-user', { roomId, username });
      if (initialConnectTimeoutRef.current) {
        clearTimeout(initialConnectTimeoutRef.current);
        initialConnectTimeoutRef.current = null;
      }
    };

    const handleDisconnect = () => {
      setIsConnected(false);
      setIsConnecting(false);
      addOutput('Disconnected from server', 'error');
    };

    const handleConnectError = (error) => {
      setIsConnected(false);
      setIsConnecting(false);
      addOutput(`Connection error: ${error.message}`, 'error');

      // Auto-retry connection after 3 seconds
      setTimeout(() => {
        if (!isConnected && !isConnecting) {
          setIsConnecting(true);
          if (socket) {
            socket.connect();
          }
        }
      }, 3000);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);

    socket.on('registration-success', ({ username, isAdmin, canEdit, roomSettings: settings }) => {
      setIsRegistered(true);
      setUserInfo({ username, isAdmin, canEdit });
      setRoomSettings(settings);
      setIsConnected(true); // Ensure connection state is set
      addOutput(`Successfully registered as ${username}${isAdmin ? ' (ADMIN)' : ''}`, 'success');
    });

    socket.on('registration-error', ({ message }) => {
      addOutput(`Registration failed: ${message}`, 'error');
      setIsRegistered(false);
      // Don't disconnect on registration error, just show the error
    });

    socket.on('content-init', ({ content, language: savedLanguage, readOnly }) => {
      setContent(content || '');
      if (savedLanguage) {
        setLanguage(savedLanguage);
        const sampleCode = getSampleCode(savedLanguage);
        if (content === '') {
          setContent(sampleCode);
        }
      }

      // Update editor read-only state
      if (monacoRef.current) {
        monacoRef.current.updateOptions({ readOnly: readOnly });
      }
    });

    socket.on('content-update', ({ content, language, updatedBy, timestamp }) => {
      setContent(content || '');
      if (language && language !== 'javascript') {
        setLanguage(language);
      }
      if (updatedBy && updatedBy !== username) {
        addOutput(`${updatedBy} updated the code`, 'info');
      }
    });

    socket.on('language-change', ({ language, updatedBy }) => {
      if (updatedBy && updatedBy !== username) {
        setLanguage(language);
        addOutput(`${updatedBy} changed language to ${language}`, 'info');
      }
    });

    socket.on('user-joined', ({ username: joinedUser, timestamp }) => {
      if (joinedUser !== username) {
        addOutput(`${joinedUser} joined the room`, 'success');
        setPresence(prev => prev + 1);
      }
    });

    socket.on('user-left', ({ username: leftUser, timestamp }) => {
      if (leftUser !== username) {
        addOutput(`${leftUser} left the room`, 'info');
        setPresence(prev => Math.max(1, prev - 1));
      }
    });

    socket.on('code-execution', ({ code, language, result, output, executedBy }) => {
      if (executedBy && executedBy !== username) {
        addOutput(`${executedBy} executed ${language} code`, 'info');
        if (output) {
          addOutput(`Output: ${output}`, 'output');
        }
      }
    });

    socket.on('edit-permission-request', ({ username: requestingUser, userId, timestamp }) => {
      if (userInfo?.isAdmin) {
        setPendingPermissionRequests(prev => [...prev, { username: requestingUser, userId, timestamp }]);
        addOutput(`${requestingUser} is requesting permission to edit code`, 'info');
      }
    });

    socket.on('permission-updated', ({ canEdit }) => {
      setUserInfo(prev => ({ ...prev, canEdit }));
      if (monacoRef.current) {
        monacoRef.current.updateOptions({ readOnly: !canEdit });
      }
      addOutput(`Edit permission ${canEdit ? 'granted' : 'revoked'}`, canEdit ? 'success' : 'warning');
    });

    socket.on('user-permission-changed', ({ username: changedUser, canEdit, updatedBy }) => {
      if (changedUser !== username) {
        addOutput(`${changedUser} edit permission ${canEdit ? 'granted' : 'revoked'} by ${updatedBy}`, 'info');
      }
    });

    socket.on('room-settings-updated', ({ settings, updatedBy }) => {
      setRoomSettings(settings);
      addOutput(`Room settings updated by ${updatedBy}`, 'info');
    });

    socket.on('admin-transferred', ({ message }) => {
      setUserInfo(prev => ({ ...prev, isAdmin: true }));
      addOutput(message, 'success');
    });

    socket.on('new-message', (chatMessage) => {
      setChatMessages(prev => [...prev, chatMessage]);
    });

    socket.on('left-room', ({ message }) => {
      addOutput(message, 'success');
      // Redirect to home after a short delay
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    });

    socket.on('presence', ({ count }) => setPresence(count));

    // If already connected, join room immediately
    if (socket.connected) {
      handleConnect();
    }

    // Set a timeout to show connecting state (cleared on connect)
    initialConnectTimeoutRef.current = setTimeout(() => {
      if (!socket.connected) {
        setIsConnecting(false);
        addOutput('Connection timeout. Please check if the backend server is running.', 'error');
      }
    }, 12000);

    return () => {
      if (initialConnectTimeoutRef.current) {
        clearTimeout(initialConnectTimeoutRef.current);
        initialConnectTimeoutRef.current = null;
      }
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('registration-success');
      socket.off('registration-error');
      socket.off('content-init');
      socket.off('content-update');
      socket.off('language-change');
      socket.off('user-joined');
      socket.off('user-left');
      socket.off('code-execution');
      socket.off('edit-permission-request');
      socket.off('permission-updated');
      socket.off('user-permission-changed');
      socket.off('room-settings-updated');
      socket.off('admin-transferred');
      socket.off('new-message');
      socket.off('left-room');
      socket.off('presence');
    }
  }, [socket, roomId, username]);

  // Periodic connection status check
  useEffect(() => {
    if (!socket) return;

    const checkConnection = () => {
      if (socket.connected && !isConnected) {
        setIsConnected(true);
        setIsConnecting(false);
      } else if (!socket.connected && isConnected) {
        setIsConnected(false);
        setIsConnecting(false);
      }
    };

    const interval = setInterval(checkConnection, 2000);
    return () => clearInterval(interval);
  }, [socket, isConnected]);

  // Cleanup socket on unmount
  useEffect(() => {
    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [socket]);

  // Debounce sender
  useEffect(() => {
    const h = setTimeout(() => {
      socket.emit('content-change', { roomId, content });
    }, 250);
    return () => clearTimeout(h);
  }, [socket, roomId, content]);

  const addOutput = (message, type = 'info') => {
    setOutput(prev => {
      const next = [...prev, { message, type, timestamp: new Date().toLocaleTimeString() }];
      try { localStorage.setItem('cc_output', JSON.stringify(next.slice(-300))); } catch { }
      return next;
    });
  };

  const clearOutput = () => {
    setOutput([]);
    try { localStorage.removeItem('cc_output'); } catch { }
  };

  const runCode = async () => {
    if (!content.trim()) {
      addOutput('No code to execute', 'error');
      return;
    }

    setIsRunning(true);
    addOutput('Running code...', 'info');

    try {
      const response = await fetch('http://localhost:4000/api/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code: content, language, input: stdinText || '' }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `HTTP error! status: ${response.status}`);
      }

      if (data.error) {
        addOutput(`Error: ${data.error}`, 'error');
      } else {
        if (data.result && data.result.output) {
          addOutput(`Output:\n${data.result.output}`, 'success');
        }
        if (data.result && data.result.result !== undefined) {
          addOutput(`Return value: ${data.result.result}`, 'success');
        }
        if (!data.result || (!data.result.output && data.result.result === undefined)) {
          addOutput('Code executed successfully (no output)', 'success');
        }

        // Emit code execution event to other users
        if (socket && socket.connected) {
          socket.emit('code-execution', {
            roomId,
            code: content,
            language,
            result: data.result?.result,
            output: data.result?.output
          });
        }
      }
    } catch (error) {
      if (error.message.includes('fetch') || error.message.includes('Failed to fetch')) {
        addOutput('Backend server is not running. Please start the backend server first.', 'error');
        addOutput('Run: cd backend && npm run dev', 'info');
      } else {
        addOutput(`Execution failed: ${error.message}`, 'error');
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleLanguageChange = (newLanguage) => {
    setLanguage(newLanguage);
    addOutput(`Language changed to ${newLanguage}`, 'info');

    // Update sample code based on language
    const sampleCode = getSampleCode(newLanguage);
    setContent(sampleCode);

    // Emit language change to other users
    if (socket && socket.connected) {
      socket.emit('language-change', { roomId, language: newLanguage });
    }
  };

  // Debounced function to emit content changes
  const debouncedEmitContent = useMemo(() => {
    let timeoutId;
    return (newContent) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (socket && socket.connected) {
          socket.emit('content-change', {
            roomId,
            content: newContent,
            language
          });
        }
      }, 300); // 300ms debounce
    };
  }, [socket, roomId, language]);

  // Handle content changes from Monaco editor
  const handleContentChange = (value) => {
    if (!userInfo?.canEdit) {
      addOutput('You do not have permission to edit code', 'error');
      return;
    }
    setContent(value);
    debouncedEmitContent(value);
  };

  // Handle permission requests (admin only)
  const handlePermissionRequest = (username, canEdit) => {
    if (socket && socket.connected && userInfo?.isAdmin) {
      socket.emit('grant-edit-permission', { roomId, username, canEdit });

      // Remove from pending requests
      setPendingPermissionRequests(prev =>
        prev.filter(req => req.username !== username)
      );
    }
  };

  // Update room settings (admin only)
  const updateRoomSettings = (newSettings) => {
    if (socket && socket.connected && userInfo?.isAdmin) {
      socket.emit('update-room-settings', {
        roomId,
        settings: { ...roomSettings, ...newSettings }
      });
    }
  };

  // Request edit permission (non-admin users)
  const requestEditPermission = () => {
    if (socket && socket.connected && !userInfo?.canEdit) {
      socket.emit('request-edit-permission', { roomId, username });
      addOutput('Requesting edit permission from admin...', 'info');
    }
  };

  // Leave room
  const handleLeaveRoom = () => {
    if (socket && socket.connected) {
      socket.emit('leave-room');
      setShowLeaveConfirm(false);
    }
  };

  // Send chat message
  const sendMessage = (e) => {
    e.preventDefault();
    if (newMessage.trim() && socket && socket.connected) {
      socket.emit('send-message', { roomId, message: newMessage.trim() });
      setNewMessage('');
    }
  };

  // Toggle chat visibility
  const toggleChat = () => {
    setShowChat(!showChat);
  };

  const getSampleCode = (lang) => {
    const samples = {
      javascript: `// JavaScript Sample Code
console.log("Hello, World!");

// Simple function example
function greet(name) {
  return "Hello, " + name + "!";
}

console.log(greet("Developer"));

// Array operations
const numbers = [1, 2, 3, 4, 5];
const doubled = numbers.map(n => n * 2);
console.log("Original:", numbers);
console.log("Doubled:", doubled);`,

      typescript: `// TypeScript Sample Code
interface User {
  name: string;
  age: number;
}

function greet(user: User): string {
  return \`Hello, \${user.name}! You are \${user.age} years old.\`;
}

const user: User = { name: "Developer", age: 25 };
console.log(greet(user));

// Array with types
const numbers: number[] = [1, 2, 3, 4, 5];
const doubled = numbers.map(n => n * 2);
console.log("Doubled:", doubled);`,

      python: `# Python Sample Code
print("Hello, World!")

# Simple function example
def greet(name):
    return f"Hello, {name}!"

print(greet("Developer"))

# List operations
numbers = [1, 2, 3, 4, 5]
doubled = [n * 2 for n in numbers]
print("Original:", numbers)
print("Doubled:", doubled)

# Dictionary example
person = {"name": "Developer", "age": 25}
print(f"Name: {person['name']}, Age: {person['age']}")`,

      cpp: `// C++ Sample Code
#include <iostream>
#include <vector>
#include <string>

using namespace std;

string greet(string name) {
    return "Hello, " + name + "!";
}

int main() {
    cout << "Hello, World!" << endl;
    cout << greet("Developer") << endl;
    
    // Vector operations
    vector<int> numbers = {1, 2, 3, 4, 5};
    cout << "Original: ";
    for (int num : numbers) {
        cout << num << " ";
    }
    cout << endl;
    
    return 0;
}`,

      java: `// Java Sample Code
public class Main {
    public static String greet(String name) {
        return "Hello, " + name + "!";
    }
    
    public static void main(String[] args) {
        System.out.println("Hello, World!");
        System.out.println(greet("Developer"));
        
        // Array operations
        int[] numbers = {1, 2, 3, 4, 5};
        System.out.print("Original: ");
        for (int num : numbers) {
            System.out.print(num + " ");
        }
        System.out.println();
    }
}`,

      csharp: `// C# Sample Code
using System;
using System.Linq;

class Program {
    static string Greet(string name) {
        return $"Hello, {name}!";
    }
    
    static void Main() {
        Console.WriteLine("Hello, World!");
        Console.WriteLine(Greet("Developer"));
        
        // Array operations
        int[] numbers = {1, 2, 3, 4, 5};
        var doubled = numbers.Select(n => n * 2);
        Console.WriteLine("Original: " + string.Join(" ", numbers));
        Console.WriteLine("Doubled: " + string.Join(" ", doubled));
    }
}`,

      php: `<?php
// PHP Sample Code
echo "Hello, World!\n";

// Simple function example
function greet($name) {
    return "Hello, " . $name . "!";
}

echo greet("Developer") . "\n";

// Array operations
$numbers = [1, 2, 3, 4, 5];
$doubled = array_map(function($n) { return $n * 2; }, $numbers);
echo "Original: " . implode(" ", $numbers) . "\n";
echo "Doubled: " . implode(" ", $doubled) . "\n";
?>`
    };

    return samples[lang] || samples.javascript;
  };

  const handleManualConnect = () => {
    if (socket) {
      setIsConnecting(true);
      setIsConnected(false);
      socket.connect();

      // Add a timeout to prevent infinite connecting state
      setTimeout(() => {
        if (!socket.connected) {
          setIsConnecting(false);
          addOutput('Manual connection attempt failed', 'error');
        }
      }, 10000);
    }
  };

  return (
    <AppContainer>
      <Header>
        <HeaderLeft>
          <Logo to="/">🚀 CodeCollab</Logo>
          <Input
            placeholder="Your name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <Input
            placeholder="Room ID"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
          />
        </HeaderLeft>
        <HeaderRight>
          {userInfo?.isAdmin && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginRight: '10px' }}>
              <label style={{ color: '#fff', fontSize: '12px' }}>
                <input
                  type="checkbox"
                  checked={roomSettings.allowUserEdits}
                  onChange={(e) => updateRoomSettings({ allowUserEdits: e.target.checked })}
                  style={{ marginRight: '5px' }}
                />
                Allow User Edits
              </label>
            </div>
          )}
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            style={{
              background: '#3c3c3c',
              border: '1px solid #5a5a5a',
              color: '#ffffff',
              padding: '8px 12px',
              borderRadius: '4px',
              fontSize: '14px'
            }}
          >
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="python">Python</option>
            <option value="cpp">C++</option>
            <option value="java">Java</option>
            <option value="csharp">C#</option>
            <option value="php">PHP</option>
            <option value="ruby">Ruby</option>
            <option value="go">Go</option>
            <option value="rust">Rust</option>
          </select>
          <RunButton onClick={runCode} disabled={isRunning}>
            {isRunning ? <LoadingSpinner /> : '▶ Run'}
          </RunButton>
          <StatusBadge $online={isConnected}>
            {isConnecting ? 'Connecting...' : (isConnected ? 'Connected' : 'Disconnected')}
          </StatusBadge>
          {!isConnected && !isConnecting && (
            <Button onClick={handleManualConnect} style={{ fontSize: '12px', padding: '4px 8px' }}>
              🔄 Reconnect
            </Button>
          )}
          {isConnecting && (
            <div style={{
              background: '#ff9800',
              color: 'white',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '12px',
              animation: 'pulse 1.5s infinite'
            }}>
              ⏳ Connecting...
            </div>
          )}
          {userInfo && (
            <div style={{
              background: userInfo.isAdmin ? '#ffd700' : '#4CAF50',
              color: '#000',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '12px',
              fontWeight: 'bold'
            }}>
              {userInfo.isAdmin ? '👑 ADMIN' : '👤 USER'}
            </div>
          )}
          {userInfo && !userInfo.canEdit && (
            <Button
              onClick={requestEditPermission}
              style={{
                background: '#ff9800',
                color: 'white',
                border: 'none',
                padding: '4px 8px',
                borderRadius: '4px',
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              🔓 Request Edit Permission
            </Button>
          )}
          <Button
            onClick={toggleChat}
            style={{
              background: '#667eea',
              color: 'white',
              border: 'none',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            💬 {showChat ? 'Hide Chat' : 'Show Chat'}
          </Button>
          <Button
            onClick={() => setShowLeaveConfirm(true)}
            style={{
              background: '#e53e3e',
              color: 'white',
              border: 'none',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            🚪 Leave Room
          </Button>
          <StatusBadge $online={presence > 0}>
            {presence} online
          </StatusBadge>
        </HeaderRight>
      </Header>

      <MainContent>
        <div style={{ display: 'flex', height: '100%' }}>
          <EditorContainer style={{ flex: '2', minWidth: '300px' }}>
            <Editor
              height="100%"
              theme="vs-dark"
              language={language}
              value={content}
              onChange={handleContentChange}
              onMount={(editor) => (monacoRef.current = editor)}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                wordWrap: 'on',
                automaticLayout: true,
                scrollBeyondLastLine: false,
                roundedSelection: false,
                readOnly: false,
                cursorStyle: 'line',
                selectOnLineNumbers: true,
                renderLineHighlight: 'all',
                theme: 'vs-dark'
              }}
            />
          </EditorContainer>

          <OutputContainer style={{ flex: '1', minWidth: '300px' }}>
            <OutputHeader>
              Console Output
              <ClearButton onClick={clearOutput}>Clear</ClearButton>
            </OutputHeader>
            {/* Stdin input for programs that read from standard input */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: '8px 12px' }}>
              <input
                type="text"
                value={stdinText}
                onChange={(e) => setStdinText(e.target.value)}
                placeholder="Program input (stdin). Example: Alice"
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  border: '1px solid #555',
                  borderRadius: '6px',
                  background: '#1e1e1e',
                  color: '#fff'
                }}
              />
              <Button onClick={runCode} style={{ padding: '8px 12px' }}>Run ▶</Button>
            </div>
            <OutputContent>
              {output.length === 0 ? (
                <div style={{ color: '#888', fontStyle: 'italic' }}>
                  Run your code to see output here...
                </div>
              ) : (
                output.map((item, index) => {
                  const OutputComponent =
                    item.type === 'error' ? ErrorOutput :
                      item.type === 'success' ? SuccessOutput : InfoOutput;

                  return (
                    <OutputComponent key={index}>
                      <span style={{ color: '#888' }}>[{item.timestamp}] </span>
                      {item.message}
                    </OutputComponent>
                  );
                })
              )}
            </OutputContent>
          </OutputContainer>
        </div>

        {/* Admin Permission Requests Panel */}
        {userInfo?.isAdmin && pendingPermissionRequests.length > 0 && (
          <div style={{
            background: '#2d3748',
            border: '1px solid #4a5568',
            borderRadius: '8px',
            padding: '20px',
            marginTop: '20px'
          }}>
            <h3 style={{ color: '#fff', marginBottom: '15px' }}>🔐 Pending Permission Requests</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {pendingPermissionRequests.map((request, index) => (
                <div key={index} style={{
                  background: '#4a5568',
                  padding: '15px',
                  borderRadius: '6px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div>
                    <strong style={{ color: '#fff' }}>{request.username}</strong>
                    <span style={{ color: '#a0aec0', marginLeft: '10px' }}>
                      requested edit permission
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <Button
                      onClick={() => handlePermissionRequest(request.username, true)}
                      style={{
                        background: '#48bb78',
                        color: 'white',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '4px',
                        cursor: 'pointer'
                      }}
                    >
                      ✅ Grant
                    </Button>
                    <Button
                      onClick={() => handlePermissionRequest(request.username, false)}
                      style={{
                        background: '#e53e3e',
                        color: 'white',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '4px',
                        cursor: 'pointer'
                      }}
                    >
                      ❌ Deny
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Chat Interface */}
        {showChat && (
          <div style={{
            background: '#2d3748',
            border: '1px solid #4a5568',
            borderRadius: '8px',
            padding: '20px',
            marginTop: '20px',
            maxHeight: '400px',
            display: 'flex',
            flexDirection: 'column'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '15px'
            }}>
              <h3 style={{ color: '#fff', margin: 0 }}>💬 Room Chat</h3>
              <span style={{ color: '#a0aec0', fontSize: '14px' }}>
                {chatMessages.length} messages
              </span>
            </div>

            {/* Chat Messages */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              marginBottom: '15px',
              maxHeight: '250px',
              padding: '10px',
              background: '#4a5568',
              borderRadius: '6px'
            }}>
              {chatMessages.length === 0 ? (
                <div style={{ color: '#a0aec0', textAlign: 'center', fontStyle: 'italic' }}>
                  No messages yet. Start the conversation!
                </div>
              ) : (
                chatMessages.map((msg, index) => (
                  <div key={index} style={{
                    marginBottom: '10px',
                    padding: '8px',
                    background: msg.isAdmin ? '#ffd70020' : '#2d3748',
                    borderRadius: '6px',
                    border: msg.isAdmin ? '1px solid #ffd70040' : '1px solid #4a5568'
                  }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '5px'
                    }}>
                      <span style={{
                        color: msg.isAdmin ? '#ffd700' : '#4CAF50',
                        fontWeight: 'bold',
                        fontSize: '12px'
                      }}>
                        {msg.username} {msg.isAdmin ? '👑' : ''}
                      </span>
                      <span style={{ color: '#a0aec0', fontSize: '10px' }}>
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div style={{ color: '#fff', fontSize: '14px' }}>
                      {msg.message}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Message Input */}
            <form onSubmit={sendMessage} style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type your message..."
                style={{
                  flex: 1,
                  padding: '10px',
                  border: '1px solid #4a5568',
                  borderRadius: '6px',
                  background: '#4a5568',
                  color: '#fff',
                  fontSize: '14px'
                }}
                maxLength={500}
              />
              <Button
                type="submit"
                disabled={!newMessage.trim()}
                style={{
                  background: '#667eea',
                  color: 'white',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Send
              </Button>
            </form>
          </div>
        )}
      </MainContent>

      {/* Leave Room Confirmation Modal */}
      {showLeaveConfirm && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: '#2d3748',
            padding: '30px',
            borderRadius: '12px',
            border: '1px solid #4a5568',
            maxWidth: '400px',
            width: '90%',
            textAlign: 'center'
          }}>
            <h3 style={{ color: '#fff', marginBottom: '20px' }}>🚪 Leave Room?</h3>
            <p style={{ color: '#a0aec0', marginBottom: '25px', lineHeight: '1.5' }}>
              Are you sure you want to leave this room?
              {userInfo?.isAdmin && ' If you are the admin, admin role will be transferred to another user.'}
            </p>
            <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
              <Button
                onClick={() => setShowLeaveConfirm(false)}
                style={{
                  background: '#4a5568',
                  color: '#fff',
                  border: 'none',
                  padding: '12px 24px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleLeaveRoom}
                style={{
                  background: '#e53e3e',
                  color: '#fff',
                  border: 'none',
                  padding: '12px 24px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Leave Room
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppContainer>
  )
}

export default App
