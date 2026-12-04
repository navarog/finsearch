import React from "react";
import { useT } from "../i18n/language";


const EmojiButton = ({ query, setQuery, icon }) => {
    const t = useT();
    return <img src={require(`../assets/icons/${icon}.svg`)} className={icon} alt={t.symbol(icon)} onClick={() => setQuery({ ...query, text: query.text + `[${icon}]` })}></img>
}

export default EmojiButton