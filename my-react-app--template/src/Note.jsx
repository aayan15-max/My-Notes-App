import "react";
import { FaTrash } from "react-icons/fa";


function Note(props) {

  function handleClick() {
    props.onDelete(props.id);
  }

  return (
   <div
 
  className="note"
  style={{
    backgroundColor: props.color || "#ffffff"
  }}
>
    
      <h1>{props.title}</h1>
      <p>{props.content}</p>
      <p className="date">
        {props.date}
      </p>
      <button onClick={handleClick}><FaTrash /></button>
    </div>
  );
}

export default Note;