# PrestaShop Module

Generate AI product images, remove backgrounds, and bulk-process your PrestaShop catalog with the FOTOhub AI module.

## Installation

The repository has no release archive. The module is its `fotohubai/` directory:

```bash
git clone https://github.com/fotohubapp/prestashop-module.git
cp -r prestashop-module/fotohubai /var/www/prestashop/modules/
cd /var/www/prestashop
php bin/console prestashop:module install fotohubai
```

To install from the back office instead, zip the `fotohubai/` directory and use **Modules → Module Manager → Upload a Module**.

## Configuration

After installation, go to **Modules → FOTOhub AI → Configure**:

| Setting | Description |
|---------|-------------|
| API Key | Your FOTOhub API key (`fh_live_...`) |
| Default Model | Image generation model (default: `seedream-5-0-260128`) |
| Image Width | Default width for generated images |
| Image Height | Default height for generated images |

Click **Test Connection** to verify your API key works.

## Features

### Product Image Generation

Generate AI images directly from the product edit page:

1. Edit any product in **Catalog → Products**
2. Go to the **Images** tab
3. Click **"Generate with FOTOhub AI"** button
4. The module auto-creates a prompt from product name, category, and features
5. Choose style and number of images
6. Generated images are added to the product gallery

### Bulk Catalog Processing

The module adds **Bulk Processing**, **Drafts Review**, **Video Generation**, **Creative Tools**, **AI Copywriter** and **Analytics** pages under its FOTOhub AI menu entry. Pick products by category or missing images, choose an operation, and review the results.

::: warning Text and video features
The module asks for chat model names (Google Flash aliases and similar) and a video model that are switched off or no longer accepted by the API, so copywriting and video generation with default settings fail with `400`. Image generation and background removal use separate endpoints.
:::

### Background Removal

Remove backgrounds from product images:

1. Edit product → Images tab
2. Select an existing image
3. Click **"Remove Background"**
4. Transparent PNG is saved as a new product image

### Image Upscaling

Upscale low-resolution product images:

1. Edit product → Images tab
2. Select image to upscale
3. Click **"Upscale (2x/4x)"**
4. High-resolution version replaces the original

## Hooks

The module uses PrestaShop hooks for seamless integration:

| Hook | Purpose |
|------|---------|
| `displayAdminProductsExtra` | Adds "Generate with AI" button on product page |
| `actionAdminProductsControllerSaveAfter` | Runs after a product is saved |
| `displayBackOfficeHeader` | Loads admin CSS/JS assets |

## Smarty Variables

In custom templates, access FOTOhub data:

```smarty
{* Check if FOTOhub is configured *}
{if $fotohub_configured}
  <p>Balance: {$fotohub_credits}</p>
  <p>Plan: {$fotohub_plan}</p>
{/if}
```

## API Client

The module includes `FotoHubApiClient` class for custom development:

```php
// In a custom PrestaShop controller or module
require_once _PS_MODULE_DIR_ . 'fotohubai/classes/FotoHubApiClient.php';

$client = new FotoHubApiClient(
    Module::getInstanceByName('fotohubai')->getDecryptedApiKey()
);

// Generate an image
$result = $client->generateImage(
    'Professional product photo: ' . $product->name,
    ['model' => 'seedream-5-0-260128', 'width' => 1024, 'height' => 1024]
);

// Remove background
$result = $client->removeBackground($imageUrl);

// Check balance
$balance = $client->getBalance();
```

## Multi-language Support

The module respects PrestaShop's multi-language system:

- Prompts are built from the active back-office language
- Generated images are assigned to all languages (shared images)
- Admin interface is translatable

## Requirements

- PrestaShop 8.0+
- PHP 8.0+
- cURL extension enabled
- Active FOTOhub account with API key

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Connection failed" | Check API key in module configuration |
| "Insufficient funds" | Top up wallet balance at fotohub.app/console |
| Images not saving | Check `img/p/` directory permissions (755) |
| Module not appearing | Clear PrestaShop cache: Advanced Parameters → Performance |
| Timeout on bulk | Reduce batch size or increase PHP `max_execution_time` |

## Links

- [GitHub: fotohubapp/prestashop-module](https://github.com/fotohubapp/prestashop-module)
- [FOTOhub Console](https://fotohub.app/console)
- [PHP SDK](/sdk/php)
- [API Reference](/api/getting-started)
