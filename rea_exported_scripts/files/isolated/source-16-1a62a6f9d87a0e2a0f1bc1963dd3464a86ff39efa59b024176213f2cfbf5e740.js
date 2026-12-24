
    if (!window.myLazyLoad) {
        window.myLazyLoad = {};
    }
    if (!window.lazyFunctions) {
        window.lazyFunctions = {};
    }

    window.myLazyLoad.update = function () {
    };

    function executeLazyFunction(element) {
        var lazyFunctionName = element.getAttribute("data-lazy-function");

        var lazyFunction = window.lazyFunctions[lazyFunctionName];

        if (!lazyFunction) return;
        lazyFunction(element);
    }

    document.addEventListener('DOMContentLoaded', () => {
        window.myLazyLoad = new LazyLoad({
            unobserve_entered: true, // <- Avoid executing the function multiple times
            callback_enter: executeLazyFunction // Assigning the function defined above
        });
    })
