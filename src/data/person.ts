export const site = 'https://mustafagilor.com/';
export const image = `${site}assets/images/pp.jpg`;
export const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': site + '#person',
  name: 'Mustafa Kemal Gılor',
  alternateName: ['Mustafa Kemal Gilor', 'Mustafa Gılor', 'Mustafa Gilor'],
  givenName: 'Mustafa Kemal',
  familyName: 'Gılor',
  url: site,
  image,
  jobTitle: 'Software Engineer',
  worksFor: { '@type': 'Organization', name: 'Canonical', url: 'https://canonical.com/' },
  description: 'C++ systems engineer at Canonical and indie game developer working on virtualization, networking and game engines.',
  birthPlace: 'Izmir, Turkey',
  knowsAbout: ['C++', 'Systems programming', 'Virtualization', 'Embedded systems', 'Game development'],
  sameAs: [
    'https://www.linkedin.com/in/mustafakemalgilor/',
    'https://www.facebook.com/mustafa.gilor',
    'https://twitter.com/mgilor',
    'https://github.com/xmkg',
    'https://gitlab.com/mustafakemalgilor',
    'https://hub.docker.com/u/mustafagilor',
    'https://medium.com/@mustafagilor',
  ],
};
