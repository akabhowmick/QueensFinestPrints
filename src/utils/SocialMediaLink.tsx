import { faEbay, faEtsy, faFacebook, faInstagram } from "@fortawesome/free-brands-svg-icons";

const socialLinks = [
  {
    name: "Facebook",
    link: "https://www.facebook.com/people/QueensFinest-Prints/pfbid02vTYUysTVy569mKjooAi9EJqWzrCUQMGfTaU8MDCbTBBxrG6HrxLwc9s9Y3AiwMVAl/",
    icon: faFacebook,
  },
  { name: "Instagram", link: "https://www.instagram.com/queensfinestprints/", icon: faInstagram },
  { name: "Etsy", link: "https://www.etsy.com/shop/QueensFinestPrints", icon: faEtsy },
  { name: "eBay", link: "https://www.ebay.com/usr/chris_cards_3", icon: faEbay },
];

export const socialButtons = socialLinks.map(({ link, icon, name }) => {
  const [width, height, , , path] = icon.icon;
  return (
    <a href={link} key={link} aria-label={name} target="_blank" rel="noopener noreferrer">
      <svg className="icon" viewBox={`0 0 ${width} ${height}`} height="1em" fill="currentColor" aria-hidden="true">
        <path d={String(path)} />
      </svg>
    </a>
  );
});
