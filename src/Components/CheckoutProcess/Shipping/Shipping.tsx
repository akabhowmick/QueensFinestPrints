import { Button, Container, Grid, Typography, TextField, Box, MenuItem } from "@mui/material";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useUserContext } from "../../../providers/UserProvider";
import { checkAddress } from "../../../utils/checkAddress";
import { ArtworkFields } from "./ArtworkFields";
import type { Artwork } from "../../../utils/artwork";
import type { User } from "../../../Types/interfaces";
import { US_STATES, ZIP_PATTERN, type AddressCheckResult } from "../../../../shared/address";

const ADDRESS_FIELDS = ["addressLine1", "city", "state", "zipCode"];

export const Shipping = ({
  handleNext,
  artwork,
  onArtworkChange,
}: {
  handleNext: () => void;
  artwork: Artwork;
  onArtworkChange: (artwork: Artwork) => void;
}) => {
  const { user, setUser } = useUserContext();
  const [formValues, setFormValues] = useState<User>(user);
  const [isChecking, setIsChecking] = useState(false);
  // Set when the lookup has a doubt about the address the customer typed.
  const [concern, setConcern] = useState<AddressCheckResult | null>(null);

  const onChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormValues({ ...formValues, [e.target.name]: e.target.value });
    if (ADDRESS_FIELDS.includes(e.target.name)) setConcern(null);
  };

  const continueWith = (values: User) => {
    setUser(values);
    handleNext();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values = Object.fromEntries(
      Object.entries(formValues).map(([name, value]) => [name, value.trim()])
    ) as unknown as User;
    setFormValues(values);
    setIsChecking(true);
    const result = await checkAddress(values);
    setIsChecking(false);
    if (result.status === "not_found" || result.status === "suggestion") {
      setConcern(result);
    } else {
      // A lookup that's down shouldn't cost the shop an order.
      continueWith(values);
    }
  };

  const field = (name: keyof User, label: string, size: number, props: object = {}) => (
    <Grid size={size}>
      <TextField
        id={`checkout-${name}`}
        name={name}
        label={label}
        onChange={onChange}
        value={formValues[name]}
        fullWidth
        variant="standard"
        required
        disabled={isChecking}
        {...props}
      />
    </Grid>
  );

  return (
    <Grid container>
      <Grid size={12}>
        <Container maxWidth="md">
          <Box component="form" onSubmit={handleSubmit} className="shipping-form">
            <Grid container spacing={2}>
              <Grid size={12}>
                <Typography sx={{ fontSize: "1.25rem", marginBottom: "0" }}>
                  Your details
                </Typography>
              </Grid>
              {field("firstName", "First Name", 6, { autoComplete: "given-name", slotProps: { htmlInput: { maxLength: 100 } } })}
              {field("lastName", "Last Name", 6, { autoComplete: "family-name", slotProps: { htmlInput: { maxLength: 100 } } })}
              {field("email", "Email", 12, { type: "email", autoComplete: "email", slotProps: { htmlInput: { maxLength: 254 } } })}
              {field("phone", "Phone", 12, { type: "tel", autoComplete: "tel", slotProps: { htmlInput: { maxLength: 40 } } })}
              <Grid size={12}>
                <Typography sx={{ fontSize: "1.25rem", marginBottom: "0" }}>Address</Typography>
                <Typography variant="body2" color="text.secondary">
                  We ship within the United States only.
                </Typography>
              </Grid>
              {field("addressLine1", "Street Address", 12, { autoComplete: "address-line1", slotProps: { htmlInput: { maxLength: 200 } } })}
              {field("addressLine2", "Apartment, Suite or Unit", 12, { required: false, autoComplete: "address-line2", slotProps: { htmlInput: { maxLength: 200 } } })}
              {field("city", "City", 12, { autoComplete: "address-level2", slotProps: { htmlInput: { maxLength: 100 } } })}
              {field("state", "State", 6, {
                select: true,
                autoComplete: "address-level1",
                children: Object.entries(US_STATES).map(([code, stateName]) => (
                  <MenuItem key={code} value={code}>
                    {stateName}
                  </MenuItem>
                )),
              })}
              {field("zipCode", "Zip Code", 6, {
                autoComplete: "postal-code",
                slotProps: {
                  htmlInput: { pattern: ZIP_PATTERN, title: "5-digit ZIP code", inputMode: "numeric" },
                },
              })}

              <ArtworkFields artwork={artwork} onChange={onArtworkChange} />

              <Grid size={12} role="status">
                {concern?.status === "not_found" && (
                  <Typography>
                    We couldn't find this address. Please check the street, city and ZIP code. If
                    it's right, you can keep it.
                  </Typography>
                )}
                {concern?.suggestion && (
                  <Typography>Did you mean {concern.suggestion.display}?</Typography>
                )}
              </Grid>

              {concern?.suggestion && (
                <Grid size={12}>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={(e) => {
                      if (!concern.suggestion || !e.currentTarget.form?.reportValidity()) return;
                      const { city, zipCode } = concern.suggestion;
                      continueWith({ ...formValues, city, zipCode });
                    }}
                  >
                    Use this address
                  </Button>
                </Grid>
              )}
              <Grid size={12}>
                {concern ? (
                  <Button
                    fullWidth
                    variant="outlined"
                    onClick={(e) => {
                      if (e.currentTarget.form?.reportValidity()) continueWith(formValues);
                    }}
                  >
                    Keep the address I entered
                  </Button>
                ) : (
                  <Button fullWidth type="submit" variant="contained" color="primary" disabled={isChecking}>
                    {isChecking ? "Checking your address…" : "Next"}
                  </Button>
                )}
              </Grid>
            </Grid>
          </Box>
        </Container>
      </Grid>
    </Grid>
  );
};
