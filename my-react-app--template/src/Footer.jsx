import "react";

function Footer() {


    const currentYear = new Date().getFullYear();
  return(

   
  <footer className="footer">
    <p>Copyrights © {currentYear} My App. All rights reserved.</p>
  </footer>
  );
}

export default Footer;