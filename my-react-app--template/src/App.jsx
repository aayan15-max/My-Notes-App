import { useState, useEffect } from "react";
import Header from './Header';
import Footer from './Footer';
import Note from './Note';
import './App.css';
import CreateArea from './CreateArea';


  
function App() {

  const [notes, setNotes] = useState(() => {
    const savedNotes = localStorage.getItem("notes");
    console.log("Loaded from Local Storage:", savedNotes);

    return savedNotes ? JSON.parse(savedNotes) : [];
  });

  useEffect(() => {
    console.log("Saving to Local Storage:", notes);
    localStorage.setItem("notes", JSON.stringify(notes));
  }, [notes]);

  const [darkMode, setDarkMode] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  function toggleDarkMode() {
    setDarkMode((prevMode) => !prevMode);
  }

    function addNote(newnote){
      console.log("Received Note:", newnote);
    setNotes(prevNotes =>{
      return [...prevNotes, newnote];
        });
    }
    function deleteNote(id){
      setNotes(prevNotes =>{
        return prevNotes.filter((noteItem, index) => {
          return index !== id;
        });
      });
    }
    
    const filteredNotes = notes.filter((note) => {
  return (
    note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    note.content.toLowerCase().includes(searchTerm.toLowerCase())
  );
});

  return (

   <div>
     <Header />
     <button
       className="theme-btn"
       onClick={toggleDarkMode}
     >
       {darkMode ? "☀️ Light Mode" : "🌙 Dark Mode"}
     </button>
     <div className={darkMode ? "dark-note" : "note"}></div>
     <input
       type="text"
       placeholder="🔍 Search notes..."
       className="search"
       value={searchTerm}
  onChange={(e) => setSearchTerm(e.target.value)}
     />
     <CreateArea onAdd={addNote} />

{filteredNotes.map((noteItem, index) => (
    <Note
      key={index}
      id={index}
      title={noteItem.title}
      content={noteItem.content}
      date={noteItem.date}
      color={noteItem.color}
      onDelete={deleteNote}
    />
  ))}
      
   <Footer />
  </div> 
  );
}
 
export default App;