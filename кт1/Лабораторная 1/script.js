const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

function activateTab(selectedTab) {
    tabs.forEach((tab, index) => {
        const isSelected = tab === selectedTab;
        tab.setAttribute('aria-selected', String(isSelected));
        tab.tabIndex = isSelected ? 0 : -1;
        panels[index].hidden = !isSelected;
    });
}

tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));

    tab.addEventListener('keydown', event => {
        let nextIndex;
        switch (event.key) {
            case 'ArrowLeft': nextIndex = (index - 1 + tabs.length) % tabs.length; break;
            case 'ArrowRight': nextIndex = (index + 1) % tabs.length; break;
            case 'Home': nextIndex = 0; break;
            case 'End': nextIndex = tabs.length - 1; break;
            default: return;
        }
        event.preventDefault();
        activateTab(tabs[nextIndex]);
        tabs[nextIndex].focus();
    });
});

document.querySelector('[data-open-tab]').addEventListener('click', event => {
    const targetTab = document.getElementById(event.currentTarget.dataset.openTab);
    activateTab(targetTab);
    targetTab.focus();
});

document.querySelector('.feedback').addEventListener('submit', event => event.preventDefault());
