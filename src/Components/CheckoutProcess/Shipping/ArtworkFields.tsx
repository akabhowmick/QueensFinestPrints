import { useRef, useState, type ChangeEvent } from "react";
import { Button, Grid, TextField, Typography } from "@mui/material";
import {
  addArtworkFiles,
  ARTWORK_TYPES,
  MAX_ARTWORK_FILES,
  MAX_DESIGN_NOTE_LENGTH,
  type Artwork,
} from "../../../utils/artwork";

export const ArtworkFields = ({
  artwork,
  onChange,
}: {
  artwork: Artwork;
  onChange: (artwork: Artwork) => void;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const result = addArtworkFiles(artwork.files, Array.from(event.target.files ?? []));
    // Lets the same file be picked again after it's removed.
    event.target.value = "";
    setError(result.error);
    onChange({ ...artwork, files: result.files });
  };

  return (
    <>
      <Grid size={12}>
        <Typography component="h2" sx={{ fontSize: "1.25rem", marginBottom: "0" }}>
          Your logo or photos (optional)
        </Typography>
        <Typography variant="body2" color="text.secondary" id="artwork-help">
          Add them here and we'll get them with your order. JPG or PNG files only, up to{" "}
          {MAX_ARTWORK_FILES} images and 9 MB in total. Large, sharp images work best.
        </Typography>
      </Grid>
      <Grid size={12}>
        <input
          ref={input}
          type="file"
          accept={ARTWORK_TYPES.join(",")}
          multiple
          hidden
          data-testid="artwork-input"
          onChange={handleFiles}
        />
        <Button
          variant="outlined"
          aria-describedby="artwork-help artwork-error"
          onClick={() => input.current?.click()}
        >
          {artwork.files.length > 0 ? "Add another image" : "Add images"}
        </Button>
        <Typography id="artwork-error" role="alert" color="error" variant="body2">
          {error}
        </Typography>
        {artwork.files.length > 0 && (
          <ul className="artwork-list" aria-label="Images added">
            {artwork.files.map((file, index) => (
              <li key={`${file.name}-${file.lastModified}-${file.size}`}>
                <span>{file.name}</span>
                <Button
                  size="small"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => {
                    setError(null);
                    onChange({ ...artwork, files: artwork.files.filter((_, i) => i !== index) });
                  }}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Grid>
      <Grid size={12}>
        <TextField
          id="checkout-design-note"
          label="Notes about your design"
          value={artwork.note}
          onChange={(event) => onChange({ ...artwork, note: event.target.value })}
          fullWidth
          multiline
          variant="standard"
          slotProps={{ htmlInput: { maxLength: MAX_DESIGN_NOTE_LENGTH } }}
        />
      </Grid>
    </>
  );
};
