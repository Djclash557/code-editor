# 🚀 CodeCollab - Real-time Collaborative Code Editor

A modern, real-time collaborative code editor built with the MERN stack (MongoDB, Express.js, React, Node.js) and WebSocket technology. Features live code execution, syntax highlighting, and real-time collaboration.

## ✨ Features

- **Real-time Collaboration**: Multiple users can edit code simultaneously
- **Live Code Execution**: Run JavaScript code and see results instantly
- **Syntax Highlighting**: Professional code editor with multiple language support
- **Room-based System**: Create or join private rooms with unique IDs
- **User Presence**: See who's online in your room
- **Responsive Design**: Works seamlessly on desktop and mobile devices
- **Modern UI/UX**: Beautiful, intuitive interface with dark theme
- **WebSocket Sync**: Real-time content synchronization
- **MongoDB Persistence**: Code is automatically saved and restored

## 🛠️ Tech Stack

### Frontend
- **React 18** - UI framework
- **Vite** - Build tool and dev server
- **Monaco Editor** - Professional code editor (same as VS Code)
- **Socket.IO Client** - Real-time communication
- **React Router** - Client-side routing
- **Styled Components** - CSS-in-JS styling
- **React Split Pane** - Resizable layout

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **Socket.IO** - Real-time WebSocket server
- **MongoDB** - Database
- **Mongoose** - MongoDB ODM
- **CORS** - Cross-origin resource sharing

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd code-collab
   ```

2. **Install dependencies**
   ```bash
   # Install backend dependencies
   cd backend
   npm install
   
   # Install frontend dependencies
   cd ../frontend
   npm install
   ```

3. **Set up environment variables**
   ```bash
   # In backend directory, create .env file
   cd ../backend
   ```
   
   Create `backend/.env`:
   ```env
   PORT=4000
   MONGO_URI=mongodb://127.0.0.1:27017/collab_editor
   CLIENT_ORIGIN=http://localhost:5173
   ```

4. **Start MongoDB**
   ```bash
   # If using local MongoDB
   mongod
   
   # Or use MongoDB Atlas (cloud)
   # Update MONGO_URI in .env with your connection string
   ```

5. **Run the application**
   ```bash
   # Terminal 1: Start backend server
   cd backend
   npm run dev
   
   # Terminal 2: Start frontend development server
   cd frontend
   npm run dev
   ```

6. **Open your browser**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:4000

## 📖 Usage

### Creating a Room
1. Visit the homepage
2. Enter your name
3. Click "Create New Room"
4. Share the room URL with collaborators

### Joining a Room
1. Visit the homepage
2. Enter your name and the room ID
3. Click "Join Room"

### Collaborating
- All changes are synchronized in real-time
- See who's online in the top-right corner
- Use the language selector to change syntax highlighting
- Click "Run" to execute JavaScript code
- View output in the console panel

## 🏗️ Project Structure

```
code-collab/
├── backend/
│   ├── src/
│   │   ├── index.js          # Main server file
│   │   ├── models.js         # MongoDB schemas
│   │   └── routes.js         # API routes
│   ├── package.json
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # Main editor component
│   │   ├── main.jsx          # App entry point
│   │   ├── pages/
│   │   │   └── Home.jsx      # Landing page
│   │   ├── App.css
│   │   └── index.css
│   ├── package.json
│   └── README.md
└── README.md
```

## 🔧 API Endpoints

### WebSocket Events
- `join-room`: Join a collaboration room
- `content-change`: Broadcast code changes
- `content-init`: Initialize editor content
- `content-update`: Receive content updates
- `presence`: Room presence updates

### REST API
- `POST /api/documents` - Create or get document
- `GET /api/documents/:roomId` - Get document by room ID
- `POST /api/execute` - Execute JavaScript code

## 🎨 Customization

### Adding New Languages
1. Update the language selector in `App.jsx`
2. Add syntax highlighting support in Monaco Editor
3. Extend the backend execution endpoint

### Styling
- Modify styled components in `App.jsx` and `Home.jsx`
- Update global styles in `index.css`
- Customize Monaco Editor theme

## 🔒 Security Features

- **Code Execution Sandbox**: Safe JavaScript execution with timeout
- **Input Validation**: Server-side validation for all inputs
- **CORS Protection**: Configured for specific origins
- **Error Handling**: Comprehensive error handling and user feedback

## 🚀 Deployment

### Backend Deployment
1. Set up MongoDB (Atlas recommended for production)
2. Configure environment variables
3. Deploy to platforms like Heroku, Railway, or DigitalOcean

### Frontend Deployment
1. Build the project: `npm run build`
2. Deploy to platforms like Vercel, Netlify, or GitHub Pages
3. Update backend URL in production

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Check the documentation
- Review the code comments

## 🔮 Future Enhancements

- [ ] TypeScript support
- [ ] Python code execution
- [ ] File upload/download
- [ ] User authentication
- [ ] Room access control
- [ ] Cursor presence indicators
- [ ] Chat functionality
- [ ] Code formatting
- [ ] Git integration
- [ ] Multiple file support

---

**Happy Coding! 🎉**
