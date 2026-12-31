import { getBibleGatewayMultiUrl } from '../../services/deepLink';

describe('getBibleGatewayMultiUrl', () => {
  it('joins several chapters into one BibleGateway search', () => {
    const url = getBibleGatewayMultiUrl([
      { book: 'Salmos', chapter: 1 },
      { book: 'Salmos', chapter: 2 },
      { book: 'Proverbios', chapter: 1 },
    ]);

    expect(url).toBe(
      'https://www.biblegateway.com/passage/?search=' +
        encodeURIComponent('Salmos 1; Salmos 2; Proverbios 1') +
        '&version=TLA'
    );
  });

  it('keeps verse ranges for partial chapters', () => {
    const url = getBibleGatewayMultiUrl([
      { book: 'Salmos', chapter: 119, verseStart: 1, verseEnd: 80 },
      { book: 'Números', chapter: 5, verseStart: null, verseEnd: null },
    ]);

    expect(decodeURIComponent(url)).toContain('search=Salmos 119:1-80; Números 5&version=TLA');
  });
});
