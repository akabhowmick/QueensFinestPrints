import "./UploadImage.css";
import { useState, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { sendForm } from "../../utils/sendForm";
import { PageIntro } from "../../Components/PageIntro/PageIntro";
import { fitArtworkForUpload, type UploadPrefill } from "../../utils/artwork";

export const UploadImageForm = () => {
  // Checkout passes the customer's details along, so they don't retype them.
  const prefill = useLocation().state as UploadPrefill | null;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"idle" | "sending" | "failed">("idle");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    body.set("form", "upload");
    setStatus("sending");
    try {
      const photo = body.get("photo") as File | null;
      if (photo?.size) {
        const [fitted] = await fitArtworkForUpload([photo]);
        body.set("photo", fitted, fitted.name);
      } else {
        body.delete("photo");
      }
      if (await sendForm(body)) return navigate("/thanks");
    } catch {
      // The image couldn't be read or shrunk.
    }
    setStatus("failed");
  };

  const contactFormInput = [
    { name: "Name", label: "from_name", value: prefill?.name },
    { name: "Email", label: "reply_to", value: prefill?.email },
    { name: "Phone Number", label: "phone_number", value: prefill?.phone },
    {
      name: "Order Number",
      label: "order_number",
      value: prefill?.orderNumber ?? searchParams.get("order") ?? undefined,
    },
    { name: "Message", label: "message" },
  ];

  const contactFormInputs = contactFormInput.map(({ name, label, value }) => {
    return (
      <div key={name} className="form-field">
        <label htmlFor={label}>{name}</label>
        <input
          id={label}
          name={label}
          type="text"
          defaultValue={value}
          autoComplete="off"
          placeholder={`Your ${name.toLowerCase()}`}
          required
        />
      </div>
    );
  });

  return (
    <div className="upload-page">
      <PageIntro eyebrow="After your order" title="Send us your artwork">
        Upload the logo or photo for your piece. We'll send a design to approve before we print.
      </PageIntro>
      <div className="container">
        <form className="form-card upload-form" onSubmit={handleSubmit}>
          <input type="text" name="_honey" style={{ display: "none" }} />
          {contactFormInputs}
          <div className="form-field">
            <label htmlFor="Image-for-Customization">Image for customization</label>
            <input
              type="file"
              id="Image-for-Customization"
              name="photo"
              accept="image/png, image/jpeg"
              aria-describedby="image-help"
            />
            <p id="image-help">
              One JPG or PNG file, up to 9 MB. A large, sharp image works best.
            </p>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-block" disabled={status === "sending"}>
              {status === "sending" ? "Sending…" : "Send to our designers"}
            </button>
          </div>
          {status === "failed" && (
            <p role="alert">
              Sorry, that didn't send. Please try again, or email{" "}
              <a href="mailto:queensfinestprints@gmail.com">queensfinestprints@gmail.com</a>.
            </p>
          )}
        </form>
      </div>
    </div>
  );
};
