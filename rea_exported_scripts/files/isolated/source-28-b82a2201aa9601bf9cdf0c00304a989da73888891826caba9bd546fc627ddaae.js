
    window.isShowNavigationBottom = 0;
    window.loadScript = async function (src) {
        if (document.querySelector(`script[src="${src}"]`)) {
            return;
        }
        const script = document.createElement('script');
        script.src = src;
        document.head.appendChild(script);
        await new Promise(resolve => script.onload = resolve);
    }

    window.loadCSS = async function loadCSS(href) {
        if (document.querySelector(`link[href="${href}"]`)) {
            return;
        }
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        document.head.appendChild(link);
        return new Promise(resolve => link.onload = resolve);
    }

    function delayLoadJs(load) {
        const events = ["mousemove", "keydown", "touchmove", "touchstart"];
        const eventHandler = () => {
            if (document.readyState === "complete" || document.readyState === "interactive") {
                load();
            } else {
                document.addEventListener("DOMContentLoaded", load);
            }
            events.forEach(e => window.removeEventListener(e, eventHandler));
        };
        events.forEach(e => window.addEventListener(e, eventHandler, {passive: true, once: true}));
    }

    delayLoadJs(() => {
        document.querySelectorAll("script[data-type='lazy']").forEach(el => el.setAttribute("src", el.getAttribute("data-src")));
        document.querySelectorAll("link[data-type='lazy']").forEach(el => el.setAttribute("href", el.getAttribute("data-href")));
    });
