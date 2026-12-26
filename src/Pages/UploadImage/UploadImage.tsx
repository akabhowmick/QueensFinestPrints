import "./UploadImage.css";
import { imageUploadFormId, thankYouPage } from "../../utils/ApiKeys";
import { useLocation, useSearchParams } from "react-router-dom";
import { PageIntro } from "../../Components/PageIntro/PageIntro";
import type { UploadPrefill } from "../../utils/artwork";

export const UploadImageForm = () => {
  // Checkout passes the customer's details along, so they don't retype them.
  const prefill = useLocation().state as UploadPrefill | null;
  const [searchParams] = useSearchParams();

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
        <form
          className="form-card upload-form"
          action={imageUploadFormId}
          method="POST"
          encType="multipart/form-data"
        >
          <input type="hidden" name="_next" value={thankYouPage} />
          <input type="text" name="_honey" style={{ display: "none" }} />
          <input
            type="hidden"
            name="_subject"
            value="Customization for Queens Finest Prints order!"
          />
          <input type="hidden" name="_template" value="table" />
          {contactFormInputs}
          <div className="form-field">
            <label htmlFor="Image-for-Customization">Image for customization</label>
            <input
              type="file"
              id="Image-for-Customization"
              name="Image-for-Customization"
              accept="image/png, image/jpeg"
              aria-describedby="image-help"
            />
            <p id="image-help">
              One JPG or PNG file, up to 9 MB. A large, sharp image works best.
            </p>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-block">
              Send to our designers
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
