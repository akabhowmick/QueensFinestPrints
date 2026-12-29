import { useState, type FormEvent } from "react";
import { sendForm } from "../../utils/sendForm";

export const ContactForm = () => {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    body.set("form", "contact");
    setStatus("sending");
    setStatus((await sendForm(body)) ? "sent" : "failed");
  };

  const contactFormInput = [
    { name: "Name", label: "from_name" },
    { name: "Email", label: "reply_to" },
    { name: "Phone Number", label: "phone_number" },
  ];

  const contactFormInputs = contactFormInput.map(({ name, label }) => {
    return (
      <div key={name} className="form-field">
        <label htmlFor={label}>{name}</label>
        <input
          id={label}
          name={label}
          type="text"
          autoComplete="off"
          placeholder={`Your ${name.toLowerCase()}`}
          required
        />
      </div>
    );
  });

  const productOptions = [
    "Custom Single Card Stands",
    "Custom 3-Card Stands",
    "Custom 6-Card Stands",
    "Custom Replica Stadiums",
    "Custom Bleacher Stands",
    "Box Organizers",
    "City Skylines",
  ];

  if (status === "sent") {
    return (
      <div className="form-card" role="status">
        <p>Thanks, your message was sent. We'll reply by email.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="form-card">
      <input type="text" name="_honey" style={{ display: "none" }} />
      {contactFormInputs}
      <div className="form-field">
        <label htmlFor="design_of_interest">What are you interested in?</label>
        <select id="design_of_interest" name="design_of_interest">
          {productOptions.map((className) => {
            return (
              <option key={className} value={className}>
                {className}
              </option>
            );
          })}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="message">Message</label>
        <textarea
          id="message"
          name="message"
          placeholder="Tell us about your idea: player, team, colors, logo…"
          required
        />
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-block" disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Send message"}
        </button>
      </div>
      {status === "failed" && (
        <p role="alert">
          Sorry, that didn't send. Please try again, or email{" "}
          <a href="mailto:queensfinestprints@gmail.com">queensfinestprints@gmail.com</a>.
        </p>
      )}
    </form>
  );
};
