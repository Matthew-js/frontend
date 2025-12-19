import uuid from 'uuid';
import React, { useState, useEffect, useRef } from 'react';
import { Send, Paperclip, LogOut, User, Lock, Mail, Loader2, Hash, Plus, MessageSquare, Trash2, Settings, Shield, X } from 'lucide-react';

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:8081/api";

// Debug: log API URL
console.log("API_URL:", API_URL);

// Helper buat UUID sederhana
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// --- HELPER: DECODE JWT (Tanpa install library tambahan) ---
const parseJwt = (token) => {
  try {
    return JSON.parse(atob(token.split('.')[1]));
  } catch (e) {
    return null;
  }
};

// --- LOGIN PAGE ---
const AuthPage = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ username: '', password: '', email: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const endpoint = isLogin ? '/login' : '/register';
    
    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal login/register');

      if (isLogin) onLogin(data.token);
      else { alert("Sukses! Silakan login."); setIsLogin(true); }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900 p-4">
      <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-md">
        <h2 className="text-2xl font-bold text-center mb-6 text-gray-800">
          {isLogin ? 'Masuk ke Chat App' : 'Buat Akun Baru'}
        </h2>
        {error && <div className="bg-red-100 text-red-600 p-3 rounded mb-4 text-sm text-center">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="text" placeholder="Username" className="w-full p-3 border rounded-lg"
            value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} />
          {!isLogin && <input type="email" placeholder="Email" className="w-full p-3 border rounded-lg"
            value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />}
          <input type="password" placeholder="Password" className="w-full p-3 border rounded-lg"
            value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
          <button type="submit" disabled={loading} className="w-full bg-indigo-600 text-white p-3 rounded-lg hover:bg-indigo-700 transition font-bold">
            {loading ? <Loader2 className="animate-spin mx-auto" /> : (isLogin ? 'Masuk' : 'Daftar')}
          </button>
        </form>
        <p className="text-center mt-4 text-sm cursor-pointer text-indigo-600 hover:underline" onClick={() => setIsLogin(!isLogin)}>
          {isLogin ? "Belum punya akun? Daftar" : "Sudah punya akun? Login"}
        </p>
      </div>
    </div>
  );
};

// --- MAIN CHAT UI ---
const ChatApp = () => {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  
  const [input, setInput] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [showProfile, setShowProfile] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [showLogs, setShowLogs] = useState(false);
  const [logs, setLogs] = useState([]);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [showDeletedMessages, setShowDeletedMessages] = useState(false);
  const [deletedMessages, setDeletedMessages] = useState([]);
  const [showDeletedUsers, setShowDeletedUsers] = useState(false);
  const [deletedUsers, setDeletedUsers] = useState([]);


  // 1. REF UNTUK AUTO SCROLL (Trik WhatsApp)
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 2. Init User
  useEffect(() => {
    if (token) {
      const decoded = parseJwt(token);
      setUser(decoded);
      fetchRooms();
    }
  }, [token]);

  // 3. Auto Refresh Chat & Auto Scroll
  useEffect(() => {
    if (token && activeRoom) {
      fetchMessages();
      const interval = setInterval(fetchMessages, 3000);
      return () => clearInterval(interval);
    }
  }, [token, activeRoom]);

  // Efek khusus: Setiap kali messages berubah (ada chat baru), scroll ke bawah
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // --- API CALLS ---
  const fetchRooms = async () => {
    try {
      const res = await fetch(`${API_URL}/rooms`, { headers: { 'Authorization': `Bearer ${token}` } });
      const json = await res.json();
      if (res.ok) {
        setRooms(json.data || []);
        if (!activeRoom && json.data?.length > 0) setActiveRoom(json.data[0]);
      }
    } catch (err) { console.error(err); }
  };

  const fetchMessages = async () => {
    if (!activeRoom) return;
    try {
      console.log("📥 Fetching messages for room:", activeRoom.id);
      const res = await fetch(`${API_URL}/messages?room_id=${activeRoom.id}&limit=50`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const json = await res.json();
      console.log("Messages fetched:", json.data?.length || 0, "messages");
      // Backend ngirim data DESC (Terbaru diatas), itu bagus buat pagination.
      // Tapi di UI kita biarkan raw array-nya, nanti kita reverse pas render.
      if (res.ok) setMessages(json.data || []);
      else console.error("Error fetching messages:", json.error);
    } catch (err) { console.error("❌ Error in fetchMessages:", err); }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch(`${API_URL}/logs`, { headers: { 'Authorization': `Bearer ${token}` } });
      const json = await res.json();
      if (res.ok) setLogs(json.data || []);
    } catch (err) { console.error(err); }
  };

  const fetchAllUsers = async () => {
    try {
      const res = await fetch(`${API_URL}/users`, { headers: { 'Authorization': `Bearer ${token}` } });
      const json = await res.json();
      if (res.ok) setAllUsers(json.data || []);
    } catch (err) { console.error(err); }
  };

  const fetchDeletedMessages = async () => {
    try {
      const res = await fetch(`${API_URL}/deleted-messages`, { headers: { 'Authorization': `Bearer ${token}` } });
      const json = await res.json();
      if (res.ok) setDeletedMessages(json.data || []);
    } catch (err) { console.error(err); }
  };

  const fetchDeletedUsers = async () => {
    try {
      const res = await fetch(`${API_URL}/deleted-users`, { headers: { 'Authorization': `Bearer ${token}` } });
      const json = await res.json();
      if (res.ok) setDeletedUsers(json.data || []);
    } catch (err) { console.error(err); }
  };


  // --- CRUD ACTIONS ---
  const handleCreateRoom = async () => {
    if (!newRoomName) return;
    try {
      await fetch(`${API_URL}/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ name: newRoomName, is_group: true })
      });
      setNewRoomName(''); setShowCreateRoom(false); fetchRooms();
    } catch (err) { alert("Gagal buat room"); }
  };

  const handleDeleteRoom = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm("Yakin hapus room ini?")) return;
    try {
      await fetch(`${API_URL}/rooms/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      fetchRooms();
      if (activeRoom?.id === id) setActiveRoom(null);
    } catch (err) { alert("Gagal hapus room"); }
  };

  const handleUpdateProfile = async () => {
    try {
      const res = await fetch(`${API_URL}/users/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ email: newEmail })
      });
      if (res.ok) { alert("Profil update sukses!"); setShowProfile(false); }
    } catch (err) { alert("Gagal update profil"); }
  };

  // Helper UUID sederhana untuk Idempotency Key
  const generateUUID = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input && !file) return;
    if (!activeRoom) {
      alert("Pilih room terlebih dahulu");
      return;
    }
  

    const idempotencyKey = generateUUID(); 

    const formData = new FormData();
    formData.append('content', input);
    formData.append('room_id', activeRoom.id);
    if (file) formData.append('file', file);

    try {
      setLoading(true);
      console.log("📤 Sending message to", `${API_URL}/messages`);
      console.log("Room ID:", activeRoom.id);
      console.log("Content:", input);
      
      const response = await fetch(`${API_URL}/messages`, {
        method: 'POST',
        headers: { 
            'Authorization': `Bearer ${token}`,
            'Idempotency-Key': idempotencyKey
        },
        body: formData
      });

      console.log("Response Status:", response.status);
      const responseData = await response.json();
      console.log("Response Data:", responseData);

      if (!response.ok) {
        throw new Error(responseData.error || `Error: ${response.status}`);
      }

      setInput(''); 
      setFile(null); 
      // Setelah kirim, fetch lagi biar muncul
      await fetchMessages();
    } catch (err) { 
      console.error("❌ Error sending message:", err);
      alert("Gagal kirim pesan: " + err.message);
    } finally { 
      setLoading(false); 
    }
  };
    // seting max file upload
    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        
        // Cek apakah ada file yang dipilih
        if (selectedFile) {
            // Validasi: Maksimal ...MB (10 * 1024 * 1024 bytes) // hapus salah satu 1024 bytes untuk rubah ke KB
            if (selectedFile.size > 400 * 1024) {
                alert("Waduh! File terlalu besar. Maksimal 20MB ya!");
                e.target.value = null; // Reset input biar kosong
                return;
            }
            setFile(selectedFile); 
        }
    };

  const handleLogout = () => { localStorage.removeItem('token'); setToken(null); };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm("Yakin hapus pesan ini?")) return;
    try {
      console.log("🗑️ Deleting message:", messageId);
      console.log("🔐 Token:", token ? token.substring(0, 20) + "..." : "NO TOKEN");
      
      const res = await fetch(`${API_URL}/messages/${messageId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      console.log("📥 Response status:", res.status);
      const contentType = res.headers.get("content-type");
      let data = {};
      
      if (contentType?.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        console.error("⚠️ Non-JSON response:", text);
        data = { error: "Invalid server response" };
      }
      
      console.log("📥 Response data:", data);
      
      if (res.ok) {
        alert("Pesan berhasil dihapus");
        await fetchMessages();
      } else {
        alert("Gagal hapus pesan: " + (data?.error || "Unknown error"));
      }
    } catch (err) { 
      console.error("❌ Delete error:", err);
      alert("Error: " + err.message); 
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Yakin hapus user ini?")) return;
    try {
      console.log("🗑️ Deleting user:", userId);
      console.log("🔐 Token:", token ? token.substring(0, 20) + "..." : "NO TOKEN");
      
      const res = await fetch(`${API_URL}/users/${userId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      console.log("📥 Response status:", res.status);
      const contentType = res.headers.get("content-type");
      let data = {};
      
      if (contentType?.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        console.error("⚠️ Non-JSON response:", text);
        data = { error: "Invalid server response" };
      }
      
      console.log("📥 Response data:", data);
      
      if (res.ok) {
        alert("User berhasil dihapus");
        await fetchAllUsers();
      } else {
        alert("Gagal hapus user: " + (data?.error || "Unknown error"));
      }
    } catch (err) { 
      console.error("❌ Delete error:", err);
      alert("Error: " + err.message); 
    }
  };


  if (!token) return <AuthPage onLogin={(t) => { setToken(t); localStorage.setItem('token', t); }} />;

  const isAdmin = user?.role_id === 1;

  return (
    <div className="flex h-screen bg-gray-100 font-sans overflow-hidden">
      
      {/* SIDEBAR (Sama seperti sebelumnya) */}
      <div className="w-1/4 bg-gray-900 text-white flex flex-col border-r border-gray-800">
        <div className="p-4 border-b border-gray-800 flex justify-between items-center">
          <h1 className="font-bold text-lg flex items-center gap-2">
            <MessageSquare className="text-indigo-400"/> Chat App
          </h1>
          <button onClick={() => setShowCreateRoom(!showCreateRoom)} className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white">
            <Plus size={20} />
          </button>
        </div>

        {showCreateRoom && (
          <div className="p-2 bg-gray-800 border-b border-gray-700">
            <input className="w-full p-2 text-black rounded text-sm mb-2 outline-none" placeholder="Nama Room..." value={newRoomName} onChange={e => setNewRoomName(e.target.value)} />
            <button onClick={handleCreateRoom} className="w-full bg-indigo-600 py-1 rounded text-sm hover:bg-indigo-500">Buat</button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {rooms.map(room => (
            <div key={room.id} onClick={() => setActiveRoom(room)}
              className={`group p-3 rounded-lg cursor-pointer flex justify-between items-center transition ${activeRoom?.id === room.id ? 'bg-indigo-600 text-white' : 'hover:bg-gray-800 text-gray-400'}`}
            >
              <div className="flex items-center gap-3 truncate">
                <Hash size={18} /> <span className="truncate font-medium">{room.name}</span>
              </div>
              {isAdmin && (
                <button onClick={(e) => handleDeleteRoom(e, room.id)} className="hidden group-hover:block p-1 hover:text-red-400">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-gray-800 space-y-2">
          {isAdmin && (
            <>
              <button onClick={() => { setShowAdminPanel(true); fetchAllUsers(); }} className="flex items-center gap-2 text-purple-400 hover:text-purple-300 text-sm w-full p-2 hover:bg-gray-800 rounded">
                <Shield size={16} /> Admin Panel
              </button>
              <button onClick={() => { setShowLogs(true); fetchLogs(); }} className="flex items-center gap-2 text-yellow-500 hover:text-yellow-400 text-sm w-full p-2 hover:bg-gray-800 rounded">
                <Shield size={16} /> Audit Logs
              </button>
              <button onClick={() => { setShowDeletedMessages(true); fetchDeletedMessages(); }} className="flex items-center gap-2 text-red-500 hover:text-red-400 text-sm w-full p-2 hover:bg-gray-800 rounded">
                <Trash2 size={16} /> Deleted Messages
              </button>
              <button onClick={() => { setShowDeletedUsers(true); fetchDeletedUsers(); }} className="flex items-center gap-2 text-orange-500 hover:text-orange-400 text-sm w-full p-2 hover:bg-gray-800 rounded">
                <Trash2 size={16} /> Deleted Users
              </button>
            </>
          )}
          <button onClick={handleLogout} className="flex items-center gap-2 text-red-400 hover:text-red-300 text-sm w-full p-2 hover:bg-gray-800 rounded">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </div>

      {/* CHAT AREA */}
      <div className="flex-1 flex flex-col bg-white relative">
        {/* Header */}
        <div className="h-16 border-b flex items-center px-6 justify-between bg-white shadow-sm z-10">
          <div className="flex items-center gap-2">
            <Hash className="text-gray-400" />
            <h2 className="font-bold text-gray-800">{activeRoom ? activeRoom.name : 'Pilih Room'}</h2>
          </div>
          <button onClick={() => setShowProfile(true)} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
            <Settings size={20} />
          </button>
        </div>

        {/* --- MESSAGES LIST (WHATSAPP STYLE) --- */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-gradient-to-b from-gray-50 to-white">
          
          {/* Reverse array di sini supaya pesan lama di atas, baru di bawah */}
          {[...messages].reverse().map((msg, idx, arr) => {
            const isMe = msg.sender_id === user?.user_id;
            const prevMsg = arr[idx - 1];
            const nextMsg = arr[idx + 1];
            const sameSenderAsPrev = prevMsg?.sender_id === msg.sender_id;
            const sameSenderAsNext = nextMsg?.sender_id === msg.sender_id;
            
            // Hitung apakah ada gap waktu > 5 menit
            const timeGap = prevMsg ? 
              (new Date(msg.created_at) - new Date(prevMsg.created_at)) > 5 * 60 * 1000 : true;
            
            // Debug
            if (idx === 0) console.log("📨 First message structure:", msg);
            
            return (
              <div key={msg.id}>
                {/* Timestamp separator (tampil jika ada gap waktu) */}
                {timeGap && (
                  <div className="flex justify-center my-3">
                    <span className="text-xs text-gray-400 bg-white px-3 py-1 rounded-full">
                      {new Date(msg.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', hour12: true})}
                    </span>
                  </div>
                )}
                
                {/* Show sender name jika group chat dan bukan dari saya */}
                {!isMe && !sameSenderAsPrev && (
                  <p className="text-xs font-bold text-blue-600 px-2 mb-1">{msg.sender_name}</p>
                )}
                
                {/* Chat Bubble */}
                <div className={`flex ${isMe ? 'justify-end' : 'justify-start'} mb-1`}>
                  <div className={`group max-w-xs px-4 py-2 rounded-2xl shadow-sm text-sm break-words relative ${
                    isMe 
                      ? 'bg-blue-500 text-white rounded-br-none' 
                      : 'bg-gray-200 text-gray-900 rounded-bl-none'
                  }`}>

                    {/* Delete Button (Show on hover) */}
                    {(isMe || isAdmin) && (
                      <button 
                        onClick={() => handleDeleteMessage(msg.id)}
                        className="absolute -top-8 right-0 opacity-0 group-hover:opacity-100 transition p-1 text-red-500 hover:text-red-700"
                        title="Delete message"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}


                    {/* File Attachment & Image Preview */}
                    {msg.file_path && (() => {
                      // Cek apakah file adalah gambar
                      const fileName = msg.file_path.split('/').pop();
                      const isImage = /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(fileName);
                      const fileUrl = msg.file_path.startsWith('http') ? msg.file_path : `${API_URL.replace(/\/api$/, '')}/${msg.file_path}`;
                      if (isImage) {
                        return (
                          <div className={`mb-2 flex flex-col items-${isMe ? 'end' : 'start'} gap-1`}>
                            <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="block max-w-[200px]">
                              <img src={fileUrl} alt={fileName} className="rounded-lg border max-h-48 object-contain bg-white" style={{maxWidth:'200px'}} />
                            </a>
                            <span className="text-xs text-gray-500 truncate">{fileName}</span>
                          </div>
                        );
                      } else {
                        return (
                          <div className={`mb-2 p-2 rounded flex items-center gap-2 ${isMe ? 'bg-blue-600/40' : 'bg-gray-300/40'}`}> 
                            <span className="text-lg">📎</span>
                            <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold truncate underline">{fileName}</a>
                          </div>
                        );
                      }
                    })()}

                    {/* Message Content */}
                    {msg.content && (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    )}
                    
                    {/* Time + Read Receipt */}
                    <div className={`flex items-center justify-end gap-1 mt-1 text-xs opacity-70 ${
                      isMe ? 'text-blue-100' : 'text-gray-600'
                    }`}>
                      <span>{new Date(msg.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                      {isMe && <span className="font-bold">✓✓</span>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          
          {/* Dummy element untuk target auto-scroll */}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-3 bg-white border-t border-gray-200">
            {file && (
              <div className="flex justify-between bg-blue-50 p-3 mb-2 rounded-lg border border-blue-200 shadow-sm">
                <span className="text-xs text-blue-700 font-semibold flex items-center gap-2">
                  <span className="text-lg">📎</span> {file.name}
                </span>
                <button onClick={() => setFile(null)} className="text-red-500 font-bold hover:text-red-700">✕</button>
              </div>
            )}
            <form onSubmit={handleSend} className="flex gap-2 items-center">
                <label className="cursor-pointer p-2 text-gray-400 hover:text-gray-600 transition hover:bg-gray-100 rounded-full">
                    <input type="file" className="hidden" onChange={handleFileChange} />
                    <Paperclip size={20} />
                </label>
                <input 
                    className="flex-1 bg-gray-100 border-none py-2 px-4 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm shadow-sm" 
                    placeholder="Ketik pesan..." 
                    value={input} 
                    onChange={(e) => setInput(e.target.value)} 
                    disabled={!activeRoom} 
                />
                <button type="submit" disabled={loading || !activeRoom} className="text-blue-500 hover:text-blue-600 p-2 disabled:opacity-50 disabled:hover:text-blue-500 transition">
                    {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <Send size={20} />}
                </button>
            </form>
        </div>

        {/* MODAL EDIT PROFILE & LOGS (Sama seperti sebelumnya) */}
        {showProfile && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg w-80 shadow-xl">
              <div className="flex justify-between mb-4"><h3 className="font-bold">Edit Profil</h3><button onClick={() => setShowProfile(false)}><X size={18} /></button></div>
              <input className="w-full p-2 border rounded mb-4" placeholder="Email Baru..." value={newEmail} onChange={e => setNewEmail(e.target.value)} />
              <button onClick={handleUpdateProfile} className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700">Simpan</button>
            </div>
          </div>
        )}

        {showLogs && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg w-2/3 h-2/3 shadow-xl flex flex-col">
              <div className="flex justify-between mb-4"><h3 className="font-bold flex gap-2"><Shield className="text-yellow-500"/> System Audit Logs</h3><button onClick={() => setShowLogs(false)}><X size={18} /></button></div>
              <div className="flex-1 overflow-auto border rounded bg-gray-50 p-2 font-mono text-xs">
                <table className="w-full text-left">
                  <thead><tr className="border-b"><th className="p-2">Time</th><th className="p-2">User</th><th className="p-2">Action</th><th className="p-2">Details</th></tr></thead>
                  <tbody>
                    {logs.map(log => (
                      <tr key={log.id} className="border-b hover:bg-gray-100">
                        <td className="p-2 text-gray-500">{new Date(log.timestamp).toLocaleString()}</td>
                        <td className="p-2">{log.user_id}</td>
                        <td className="p-2 font-bold text-blue-600">{log.action}</td>
                        <td className="p-2 text-gray-700">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {showAdminPanel && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg w-2/3 h-2/3 shadow-xl flex flex-col">
              <div className="flex justify-between mb-4">
                <h3 className="font-bold flex gap-2"><Shield className="text-purple-500"/> Admin Panel - Manage Users</h3>
                <button onClick={() => setShowAdminPanel(false)}><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-auto border rounded bg-gray-50 p-2">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-200 sticky top-0">
                    <tr className="border-b">
                      <th className="p-3">ID</th>
                      <th className="p-3">Username</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allUsers.map(u => (
                      <tr key={u.id} className="border-b hover:bg-gray-100">
                        <td className="p-3 font-mono text-gray-500">{u.id}</td>
                        <td className="p-3 font-semibold">{u.username}</td>
                        <td className="p-3 text-gray-600">{u.email}</td>
                        <td className="p-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                            u.role_id === 1 ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                          }`}>
                            {u.role_id === 1 ? 'Admin' : 'User'}
                          </span>
                        </td>
                        <td className="p-3">
                          {u.id !== user?.user_id && (
                            <button 
                              onClick={() => handleDeleteUser(u.id)}
                              className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 text-xs font-bold flex items-center gap-1"
                            >
                              <Trash2 size={14} /> Delete
                            </button>
                          )}
                          {u.id === user?.user_id && (
                            <span className="text-gray-400 text-xs">This is you</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {showDeletedMessages && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg w-2/3 h-2/3 shadow-xl flex flex-col">
              <div className="flex justify-between mb-4">
                <h3 className="font-bold flex gap-2"><Trash2 className="text-red-500"/> Deleted Messages (Trigger Log)</h3>
                <button onClick={() => setShowDeletedMessages(false)}><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-auto border rounded bg-gray-50 p-2">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-200 sticky top-0">
                    <tr className="border-b">
                      <th className="p-3">ID</th>
                      <th className="p-3">Message ID</th>
                      <th className="p-3">Sender ID</th>
                      <th className="p-3">Content</th>
                      <th className="p-3">Deleted At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deletedMessages.map(msg => (
                      <tr key={msg.id} className="border-b hover:bg-gray-100">
                        <td className="p-3 font-mono text-xs text-gray-500">{msg.id}</td>
                        <td className="p-3 font-mono text-xs">{msg.message_id}</td>
                        <td className="p-3 font-mono text-xs">{msg.sender_id}</td>
                        <td className="p-3 text-gray-700 truncate max-w-xs">{msg.content}</td>
                        <td className="p-3 text-gray-500 text-xs">{new Date(msg.deleted_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {showDeletedUsers && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg w-2/3 h-2/3 shadow-xl flex flex-col">
              <div className="flex justify-between mb-4">
                <h3 className="font-bold flex gap-2"><Trash2 className="text-orange-500"/> Deleted Users (Trigger Log)</h3>
                <button onClick={() => setShowDeletedUsers(false)}><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-auto border rounded bg-gray-50 p-2">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-200 sticky top-0">
                    <tr className="border-b">
                      <th className="p-3">ID</th>
                      <th className="p-3">User ID</th>
                      <th className="p-3">Username</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Deleted At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deletedUsers.map(u => (
                      <tr key={u.id} className="border-b hover:bg-gray-100">
                        <td className="p-3 font-mono text-xs text-gray-500">{u.id}</td>
                        <td className="p-3 font-mono text-xs">{u.user_id}</td>
                        <td className="p-3 font-semibold">{u.username}</td>
                        <td className="p-3 text-gray-600">{u.email}</td>
                        <td className="p-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                            u.role_id === 1 ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                          }`}>
                            {u.role_id === 1 ? 'Admin' : 'User'}
                          </span>
                        </td>
                        <td className="p-3 text-gray-500 text-xs">{new Date(u.deleted_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default ChatApp;