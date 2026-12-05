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
import { useRulingText, useT } from "../i18n/language";

const theme = createTheme({
  typography: { fontFamily: "Barlow Condensed, sans-serif", fontSize: 15 },
});

function cardTitle(card, t) {
  return card.group === "forage" ? t("{name} (forage fish)", { name: card.name }) : card.name;
}

export function RulingsDialog({ card, open, onClose }) {
  const t = useT();
  // A ruling in the language shown, in English where the language has none.
  const rulingText = useRulingText();
  const rulings = rulingsFor(card.id);
  return (
    <ThemeProvider theme={theme}>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" scroll="paper">
        <DialogTitle className="rulings-title">
          {t("Rulings: {title}", { title: cardTitle(card, t) })}
          <IconButton aria-label={t("Close")} onClick={onClose} className="rulings-close">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <ul className="rulings-list">
            {rulings.map((ruling) => (
              <li key={ruling.id}>
                <p>{rulingText(ruling)}</p>
                <p className="rulings-sources">
                  {/* The label, then who answered and when, as the source
                      has them. The colon stays here: the label, the colon,
                      the space, the name and the date are the pieces the
                      page was put together from before, and only from the
                      same pieces is the line under the link drawn to the
                      pixel as it was (see t.rich in src/i18n/i18n.mjs). A
                      language that writes another colon needs the line as
                      one text; see README, "Languages". */}
                  {ruling.sources.map((source, index) => (
                    <a
                      key={source.url}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {index === 0 ? t("Source") : t("Source {number}", { number: index + 1 })}:{" "}
                      {source.author}
                      {source.date ? `, ${source.date}` : ""}
                    </a>
                  ))}
                </p>
              </li>
            ))}
          </ul>
          <p className="rulings-disclaimer">
            {t("Rulings are based on Stonemaier Games' public answers on stonemaiergames.com; follow the links for their exact words. Finsearch is a fan site, not an official Stonemaier Games product.")}
          </p>
        </DialogContent>
      </Dialog>
    </ThemeProvider>
  );
}

export function RulingsBadge({ card }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const count = rulingsFor(card.id).length;
  if (count === 0) {
    return null;
  }
  const label = t.plural(count, "{count} ruling for {title}", "{count} rulings for {title}", { title: cardTitle(card, t) });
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
  const t = useT();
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
          label={t("Has rulings ({count})", { count })}
        />
      </div>
    </ThemeProvider>
  );
}
