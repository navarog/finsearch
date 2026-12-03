import GavelIcon from "@mui/icons-material/Gavel";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Switch,
  ThemeProvider,
  Tooltip,
  createTheme,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useState } from "react";
import "./Rulings.css";
import { rulingsFor } from "./rulings";

const theme = createTheme({
  typography: { fontFamily: "Barlow Condensed, sans-serif", fontSize: 15 },
});

function cardTitle(card) {
  return card.group === "forage" ? `${card.name} (forage fish)` : card.name;
}

export function RulingsDialog({ card, open, onClose }) {
  const rulings = rulingsFor(card.id);
  return (
    <ThemeProvider theme={theme}>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" scroll="paper">
        <DialogTitle className="rulings-title">
          Rulings: {cardTitle(card)}
          <IconButton aria-label="Close" onClick={onClose} className="rulings-close">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <ul className="rulings-list">
            {rulings.map((ruling) => (
              <li key={ruling.id}>
                <p>{ruling.text}</p>
                <p className="rulings-sources">
                  {ruling.sources.map((source, index) => (
                    <a
                      key={source.url}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {index === 0 ? "Source" : `Source ${index + 1}`}:{" "}
                      {source.author}
                      {source.date ? `, ${source.date}` : ""}
                    </a>
                  ))}
                </p>
              </li>
            ))}
          </ul>
          <p className="rulings-disclaimer">
            Rulings are based on Stonemaier Games' public answers on
            stonemaiergames.com; follow the links for their exact words.
            Finsearch is a fan site, not an official Stonemaier Games product.
          </p>
        </DialogContent>
      </Dialog>
    </ThemeProvider>
  );
}

export function RulingsBadge({ card }) {
  const [open, setOpen] = useState(false);
  const count = rulingsFor(card.id).length;
  if (count === 0) {
    return null;
  }
  const label = `${count} ${count === 1 ? "ruling" : "rulings"} for ${cardTitle(card)}`;
  return (
    <>
      <Tooltip title={label}>
        <button
          type="button"
          className="rulings-badge"
          aria-label={label}
          onClick={() => setOpen(true)}
        >
          <GavelIcon fontSize="inherit" />
          <span>{count}</span>
        </button>
      </Tooltip>
      {open && <RulingsDialog card={card} open={open} onClose={() => setOpen(false)} />}
    </>
  );
}

export function RulingsFilter({ checked, onChange, count }) {
  return (
    <ThemeProvider theme={theme}>
      <div className="rulings-filter">
        <FormControlLabel
          control={
            <Switch
              checked={checked}
              onChange={(e) => onChange(e.target.checked)}
              size="small"
            />
          }
          label={`Has rulings (${count})`}
        />
      </div>
    </ThemeProvider>
  );
}
