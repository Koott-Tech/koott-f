/** @jest-environment node */
import { existsSync, readdirSync } from 'node:fs';
import { cutoutOf, therapistPhoto } from '../therapistPhoto';

const FOLDER = 'public/therapists';
const pictures = (folder) => readdirSync(folder).filter((f) => f.endsWith('.webp'));

it('every photo the site keeps has its copy without a background, and the copy is there', () => {
  for (const f of pictures(FOLDER)) {
    expect(cutoutOf(`/therapists/${f}`)).toBe(`/therapists/cutout/${f}`);
    expect(existsSync(`${FOLDER}/cutout/${f}`)).toBe(true);
  }
});

it('the three whose photo is on Wix have theirs too', () => {
  for (const [id, name] of [
    ['624142_4a5eb1cf3e89448b8d38e00684f1715a', 'madhuri-anil-pawar'],
    ['624142_0cbd8ce0093c4cebaf1eefcb64141a0c', 'neeraja-s-mahesh'],
    ['624142_8e1c93b782324718bbb526fac534aab3', 'renima-k-prema'],
  ]) {
    expect(cutoutOf(`https://static.wixstatic.com/media/${id}~mv2.webp`)).toBe(`/therapists/cutout/${name}.webp`);
    expect(existsSync(`${FOLDER}/cutout/${name}.webp`)).toBe(true);
  }
});

it('one photo per therapist: the card\'s, wherever it is asked for; any other picture is drawn as it is', () => {
  expect(therapistPhoto({ cover_image_url: '/therapists/r-arun.webp', profile_picture_url: 'https://x.test/old.jpg' })).toBe('/therapists/cutout/r-arun.webp');
  expect(therapistPhoto({ profile_picture_url: 'https://x.test/new.jpg' })).toBe('https://x.test/new.jpg');
  expect(cutoutOf('/therapists/somebody-new.webp')).toBe('/therapists/somebody-new.webp');
  expect(therapistPhoto(null)).toBe('');
});
