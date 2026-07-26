import { useState } from "react";
import { generateTitle } from "./services/ai";
import { FaMicrophone, FaMagic, FaPlus } from "react-icons/fa";

function CreateArea(props) {
  const [note, setNote] = useState({
    title: "",
    content: ""
  });

  function handleChange(event) {
    const { name, value } = event.target;

    setNote((prevNote) => ({
      ...prevNote,
      [name]: value
    }));
  }

  async function handleGenerateTitle() {
    if (note.content.trim() === "") {
      alert("Write some content first.");
      return;
    }

    const title = await generateTitle(note.content);

    setNote((prevNote) => ({
      ...prevNote,
      title: title
    }));
  }

  function startListening() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Speech Recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.start();

    recognition.onresult = (event) => {
  let finalTranscript = "";

  for (let i = event.resultIndex; i < event.results.length; i++) {
    if (event.results[i].isFinal) {
      finalTranscript += event.results[i][0].transcript;
    }
  }

  if (finalTranscript) {
    setNote((prevNote) => ({
      ...prevNote,
      content: prevNote.content + " " + finalTranscript
    }));
  }
};

    recognition.onerror = (event) => {
      console.log("Speech Recognition Error:", event.error);
    };

    recognition.onend = () => {
      console.log("Listening stopped");
    };
  }

  const colors = [
  "#FFF8E1", // Light Yellow
  "#E8F5E9", // Light Green
  "#E3F2FD", // Light Blue
  "#FCE4EC", // Light Pink
  "#F3E5F5"  // Light Purple
];

  function submitNote(event) {
    event.preventDefault();
    const randomColor =
  colors[Math.floor(Math.random() * colors.length)];

    props.onAdd({
      title: note.title,
      content: note.content,
      date: new Date().toLocaleDateString(),
      color: randomColor
    });

    setNote({
      title: "",
      content: ""
    });
  }

  return (
    <div>
      <form onSubmit={submitNote}>
        <input
          name="title"
          onChange={handleChange}
          value={note.title}
          placeholder="Title"
        />

        <textarea
          name="content"
          onChange={handleChange}
          value={note.content}
          placeholder="Take a note..."
          rows="unlimited"
        />

        <div className="button-container">
          <button type="button" className="voice-button" onClick={startListening}>
            <FaMicrophone /> Voice
          </button>

          <button type="button" className="ai-button" onClick={handleGenerateTitle}>
            <FaMagic /> AI Title
          </button>

          <button type="button" className="add-button" onClick={submitNote}>
            <FaPlus />
          </button>
        </div>
      </form>
    </div>
  );
}

export default CreateArea;