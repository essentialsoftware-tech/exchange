(() => {
    const root = globalThis;

    function getReleaseDate(now = new Date()) {
        return new Date(Date.UTC(now.getUTCFullYear(), 11, 25, 0, 0, 0, 0));
    }

    function canOpenGifts(now = new Date()) {
        return now.getTime() >= getReleaseDate(now).getTime();
    }

    function getReleaseMessage(now = new Date()) {
        const year = getReleaseDate(now).getUTCFullYear();
        return `Los regalos se abrirán el 25 de diciembre de ${year}.`;
    }

    root.ExchangeGiftDate = {
        getReleaseDate,
        canOpenGifts,
        getReleaseMessage
    };
})();
