import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styled from 'styled-components'

const HomeContainer = styled.div`
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
`

const Card = styled.div`
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 20px;
  padding: 40px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
  max-width: 500px;
  width: 100%;
  text-align: center;
`

const Title = styled.h1`
  color: #2d3748;
  font-size: 2.5rem;
  margin-bottom: 10px;
  font-weight: 700;
`

const Subtitle = styled.p`
  color: #718096;
  font-size: 1.1rem;
  margin-bottom: 30px;
  line-height: 1.6;
`

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 30px;
`

const Input = styled.input`
  padding: 15px 20px;
  border: 2px solid #e2e8f0;
  border-radius: 10px;
  font-size: 16px;
  transition: all 0.3s ease;
  background: white;
  
  &:focus {
    outline: none;
    border-color: #667eea;
    box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
  }
  
  &::placeholder {
    color: #a0aec0;
  }
`

const Button = styled.button`
  padding: 15px 30px;
  border: none;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  text-transform: uppercase;
  letter-spacing: 0.5px;
`

const CreateButton = styled(Button)`
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  
  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 20px rgba(102, 126, 234, 0.3);
  }
`

const JoinButton = styled(Button)`
  background: #48bb78;
  color: white;
  
  &:hover {
    background: #38a169;
    transform: translateY(-2px);
    box-shadow: 0 10px 20px rgba(72, 187, 120, 0.3);
  }
`

const Divider = styled.div`
  display: flex;
  align-items: center;
  margin: 30px 0;
  color: #a0aec0;
  
  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: #e2e8f0;
  }
  
  span {
    padding: 0 20px;
    font-size: 14px;
    text-transform: uppercase;
    letter-spacing: 1px;
  }
`

const Features = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 20px;
  margin-top: 30px;
`

const Feature = styled.div`
  text-align: center;
  padding: 20px;
  background: rgba(102, 126, 234, 0.1);
  border-radius: 15px;
  border: 1px solid rgba(102, 126, 234, 0.2);
`

const FeatureIcon = styled.div`
  font-size: 2rem;
  margin-bottom: 10px;
`

const FeatureTitle = styled.h3`
  color: #2d3748;
  font-size: 1rem;
  margin-bottom: 5px;
  font-weight: 600;
`

const FeatureDesc = styled.p`
  color: #718096;
  font-size: 0.9rem;
  line-height: 1.4;
`

const ErrorMessage = styled.div`
  color: #e53e3e;
  background: #fed7d7;
  padding: 10px;
  border-radius: 8px;
  margin-bottom: 15px;
  font-size: 14px;
`

export default function Home() {
  const [roomId, setRoomId] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const createRoom = () => {
    if (!username.trim()) {
      setError('Please enter your name');
      return;
    }
    const id = Math.random().toString(36).slice(2, 10);
    navigate(`/room/${id}`, { state: { username } });
  };

  const joinRoom = (e) => {
    e.preventDefault();
    if (!roomId.trim()) {
      setError('Please enter a room ID');
      return;
    }
    if (!username.trim()) {
      setError('Please enter your name');
      return;
    }
    setError('');
    navigate(`/room/${roomId}`, { state: { username } });
  };

  const handleInputChange = () => {
    if (error) setError('');
  };

  return (
    <HomeContainer>
      <Card>
        <Title>🚀 CodeCollab</Title>
        <Subtitle>
          Real-time collaborative code editing with admin controls and live execution.
          Create or join rooms to code together with your team.
        </Subtitle>

        {error && <ErrorMessage>{error}</ErrorMessage>}

        <Form onSubmit={joinRoom}>
          <Input
            type="text"
            placeholder="Enter your name"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              handleInputChange();
            }}
            required
          />
          <Input
            type="text"
            placeholder="Enter room ID (optional for joining)"
            value={roomId}
            onChange={(e) => {
              setRoomId(e.target.value);
              handleInputChange();
            }}
          />
          <JoinButton type="submit">
            Join Room
          </JoinButton>
        </Form>

        <Divider>
          <span>or</span>
        </Divider>

        <CreateButton onClick={createRoom}>
          Create New Room
        </CreateButton>

        <Features>
          <Feature>
            <FeatureIcon>👥</FeatureIcon>
            <FeatureTitle>Real-time Sync</FeatureTitle>
            <FeatureDesc>See changes instantly across all participants</FeatureDesc>
          </Feature>
          <Feature>
            <FeatureIcon>⚡</FeatureIcon>
            <FeatureTitle>Live Execution</FeatureTitle>
            <FeatureDesc>Run code and see results in real-time</FeatureDesc>
          </Feature>
          <Feature>
            <FeatureIcon>🎨</FeatureIcon>
            <FeatureTitle>Syntax Highlight</FeatureTitle>
            <FeatureDesc>Professional code editor with multiple languages</FeatureDesc>
          </Feature>
          <Feature>
            <FeatureIcon>👑</FeatureIcon>
            <FeatureTitle>Admin Controls</FeatureTitle>
            <FeatureDesc>Manage user permissions and room settings</FeatureDesc>
          </Feature>
          <Feature>
            <FeatureIcon>🔒</FeatureIcon>
            <FeatureTitle>Secure Rooms</FeatureTitle>
            <FeatureDesc>Private rooms with unique IDs</FeatureDesc>
          </Feature>
        </Features>
      </Card>
    </HomeContainer>
  )
}
