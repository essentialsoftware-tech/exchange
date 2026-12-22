(() => {
    const root = globalThis;

    function getReleaseDate(now = new Date()) {
        const year = now.getUTCFullYear();
        const releases = [
            Date.UTC(year, 0, 6, 0, 0, 0, 0),
            Date.UTC(year, 11, 25, 0, 0, 0, 0),
            Date.UTC(year + 1, 0, 6, 0, 0, 0, 0)
        ];
        const nextRelease = releases.find((release) => release >= now.getTime());
        return new Date(nextRelease);
    }

    function canOpenGifts(now = new Date()) {
        const month = now.getUTCMonth();
        const day = now.getUTCDate();
        return (month === 11 && day === 25) || (month === 0 && day === 6);
    }

    function getReleaseMessage(now = new Date()) {
        const release = getReleaseDate(now);
        const date = release.getUTCMonth() === 11
            ? `25 de diciembre de ${release.getUTCFullYear()}`
            : `6 de enero de ${release.getUTCFullYear()}`;
        return `Los regalos se abrirán el ${date}.`;
    }

    root.ExchangeGiftDate = {
        getReleaseDate,
        canOpenGifts,
        getReleaseMessage
    };
})();
